from datetime import date
from flask import Blueprint, request
from extensions import db
from middleware.auth import get_current_user, role_required
from models.appointment import Appointment
from models.clinical import LabTest, MedicalRecord, Prescription
from models.notification import Notification
from models.patient import Patient
from models.user import User
from services.audit_service import log_audit
from services.queue_service import _serialize_queue_with_position
from utils.id_generator import generate_code
from utils.pagination import paginate_query
from utils.response import error_response, success_response
from utils.validators import is_valid_email, parse_date

patients_bp = Blueprint("patients", __name__, url_prefix="/api/patients")


@patients_bp.get("")
@role_required("admin")
def list_patients():
    search = (request.args.get("search") or "").strip().lower()
    query = Patient.query.join(User)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            (User.full_name.ilike(like_term))
            | (User.email.ilike(like_term))
            | (User.phone.ilike(like_term))
            | (Patient.patient_code.ilike(like_term))
        )
    query = query.order_by(Patient.created_at.desc())
    if request.args.get("paginate") == "true":
        items, meta = paginate_query(query)
        return success_response([p.to_dict() for p in items], meta=meta)
    return success_response([p.to_dict() for p in query.all()])


@patients_bp.post("")
@role_required("admin")
def create_patient():
    actor = get_current_user()
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or "Patient@123"
    if not full_name or not is_valid_email(email):
        return error_response("full_name and valid email are required.", 400)
    if User.query.filter_by(email=email).first():
        return error_response("Email already exists.", 409)

    user = User(
        email=email,
        full_name=full_name,
        phone=(data.get("phone") or "").strip() or None,
        role="patient",
        is_active=bool(data.get("is_active", True)),
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    dob = parse_date(data.get("date_of_birth")) if data.get("date_of_birth") else None
    patient = Patient(
        user_id=user.id,
        patient_code=generate_code("PAT"),
        date_of_birth=dob,
        gender=(data.get("gender") or "").strip() or None,
        blood_group=(data.get("blood_group") or "").strip() or None,
        address=(data.get("address") or "").strip() or None,
        emergency_contact_name=(data.get("emergency_contact_name") or "").strip() or None,
        emergency_contact_phone=(data.get("emergency_contact_phone") or "").strip() or None,
        allergies=(data.get("allergies") or "").strip() or None,
        chronic_conditions=(data.get("chronic_conditions") or "").strip() or None,
        insurance_provider=(data.get("insurance_provider") or "").strip() or None,
        insurance_number=(data.get("insurance_number") or "").strip() or None,
    )
    db.session.add(patient)
    db.session.flush()
    log_audit(actor, "PATIENT_CREATED", "patient", patient.id, f"Admin added patient {email}")
    db.session.commit()
    return success_response(patient.to_dict(), "Patient created", 201)


@patients_bp.get("/<int:patient_id>")
@role_required("admin", "doctor", "patient")
def get_patient(patient_id):
    actor = get_current_user()
    patient = db.session.get(Patient, patient_id)
    if not patient:
        return error_response("Patient not found.", 404)

    if actor.role == "patient":
        if not actor.patient_profile or actor.patient_profile.id != patient.id:
            return error_response("Unauthorized.", 403)
    elif actor.role == "doctor":
        if not actor.doctor_profile:
            return error_response("Unauthorized.", 403)
        assigned = Appointment.query.filter_by(doctor_id=actor.doctor_profile.id, patient_id=patient.id).first()
        if not assigned:
            return error_response("You can only view patients assigned to your appointments.", 403)

    return success_response(patient.to_dict())


@patients_bp.put("/<int:patient_id>")
@role_required("admin", "patient")
def update_patient(patient_id):
    actor = get_current_user()
    patient = db.session.get(Patient, patient_id)
    if not patient:
        return error_response("Patient not found.", 404)

    if actor.role == "patient" and (not actor.patient_profile or actor.patient_profile.id != patient.id):
        return error_response("You can only update your own profile.", 403)

    data = request.get_json(silent=True) or {}
    if "full_name" in data and data["full_name"]:
        patient.user.full_name = data["full_name"].strip()
    if "phone" in data:
        patient.user.phone = (data["phone"] or "").strip() or None
    if actor.role == "admin" and "is_active" in data:
        patient.user.is_active = bool(data["is_active"])
    if "date_of_birth" in data:
        patient.date_of_birth = parse_date(data["date_of_birth"]) if data["date_of_birth"] else None

    for field in [
        "gender",
        "blood_group",
        "address",
        "emergency_contact_name",
        "emergency_contact_phone",
        "allergies",
        "chronic_conditions",
        "insurance_provider",
        "insurance_number",
    ]:
        if field in data:
            setattr(patient, field, (data[field] or "").strip() or None)

    log_audit(actor, "PATIENT_UPDATED", "patient", patient.id, f"Updated patient {patient.patient_code}")
    db.session.commit()
    return success_response(patient.to_dict(), "Patient profile updated")


@patients_bp.get("/me/dashboard")
@role_required("patient")
def my_patient_dashboard():
    user = get_current_user()
    patient = user.patient_profile
    if not patient:
        return error_response("Patient profile not found.", 404)

    today = date.today()
    upcoming = (
        Appointment.query.filter(
            Appointment.patient_id == patient.id,
            Appointment.appointment_date >= today,
            Appointment.status.in_(["Pending", "Confirmed", "Checked-In", "In Consultation"]),
        )
        .order_by(Appointment.appointment_date.asc(), Appointment.start_time.asc())
        .all()
    )
    next_appointment = upcoming[0] if upcoming else None
    active_queue = None
    for appt in upcoming:
        if appt.queue_entry and appt.queue_entry.status in ("Waiting", "Called", "In consultation"):
            active_queue = _serialize_queue_with_position(appt.queue_entry)
            break

    total_appointments = Appointment.query.filter_by(patient_id=patient.id).count()
    completed_appointments = Appointment.query.filter_by(patient_id=patient.id, status="Completed").count()
    prescriptions_count = Prescription.query.filter_by(patient_id=patient.id).count()
    lab_tests_count = LabTest.query.filter_by(patient_id=patient.id).count()

    recent_appointments = (
        Appointment.query.filter_by(patient_id=patient.id)
        .order_by(Appointment.appointment_date.desc(), Appointment.created_at.desc())
        .limit(5)
        .all()
    )
    notifications = (
        Notification.query.filter_by(user_id=user.id)
        .order_by(Notification.created_at.desc())
        .limit(6)
        .all()
    )

    return success_response(
        {
            "patient": patient.to_dict(),
            "stats": {
                "total_appointments": total_appointments,
                "upcoming_count": len(upcoming),
                "completed_appointments": completed_appointments,
                "prescriptions_count": prescriptions_count,
                "lab_tests_count": lab_tests_count,
            },
            "next_appointment": next_appointment.to_dict(include_clinical=True) if next_appointment else None,
            "active_queue": active_queue,
            "recent_activity": [a.to_dict() for a in recent_appointments],
            "notifications": [n.to_dict() for n in notifications],
        }
    )
