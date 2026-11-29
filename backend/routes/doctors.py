from datetime import date
from flask import Blueprint, request
from sqlalchemy import func
from extensions import db
from middleware.auth import get_current_user, role_required
from models.appointment import Appointment
from models.availability import DoctorAvailability
from models.department import Department
from models.doctor import Doctor
from models.patient import Patient
from models.queue import QueueEntry
from models.user import User
from services.appointment_service import get_available_slots
from services.audit_service import log_audit
from services.notification_service import create_notification
from services.queue_service import recalculate_doctor_queue
from utils.id_generator import generate_code
from utils.pagination import paginate_query
from utils.response import error_response, success_response
from utils.validators import is_valid_email

doctors_bp = Blueprint("doctors", __name__, url_prefix="/api/doctors")


@doctors_bp.get("")
def list_doctors():
    search = (request.args.get("search") or "").strip().lower()
    department_id = request.args.get("department_id", type=int)
    include_inactive = request.args.get("include_inactive") == "true"

    query = Doctor.query.join(User).join(Department)
    if not include_inactive:
        query = query.filter(User.is_active.is_(True), Department.is_active.is_(True))
    if department_id:
        query = query.filter(Doctor.department_id == department_id)
    if search:
        like_term = f"%{search}%"
        query = query.filter(
            (User.full_name.ilike(like_term))
            | (Doctor.specialization.ilike(like_term))
            | (Department.name.ilike(like_term))
        )

    query = query.order_by(User.full_name.asc())
    if request.args.get("paginate") == "true":
        items, meta = paginate_query(query)
        return success_response([d.to_dict(include_availabilities=True) for d in items], meta=meta)

    doctors = query.all()
    return success_response([d.to_dict(include_availabilities=True) for d in doctors])


@doctors_bp.get("/<int:doctor_id>")
def get_doctor(doctor_id):
    doctor = db.session.get(Doctor, doctor_id)
    if not doctor:
        return error_response("Doctor not found.", 404)
    return success_response(doctor.to_dict(include_availabilities=True))


@doctors_bp.get("/<int:doctor_id>/slots")
def doctor_slots(doctor_id):
    target_date = request.args.get("date")
    if not target_date:
        return error_response("Query parameter 'date' (YYYY-MM-DD) is required.", 400)
    data, err = get_available_slots(doctor_id, target_date)
    if err:
        return error_response(err, 400)
    return success_response(data)


@doctors_bp.post("")
@role_required("admin")
def create_doctor():
    actor = get_current_user()
    data = request.get_json(silent=True) or {}

    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or "Doctor@123"
    department_id = data.get("department_id")
    specialization = (data.get("specialization") or "").strip()

    if not full_name or not is_valid_email(email) or not department_id or not specialization:
        return error_response("full_name, valid email, department_id, and specialization are required.", 400)
    if User.query.filter_by(email=email).first():
        return error_response("A user with this email already exists.", 409)
    if not db.session.get(Department, int(department_id)):
        return error_response("Department not found.", 404)

    user = User(
        email=email,
        full_name=full_name,
        phone=(data.get("phone") or "").strip() or None,
        role="doctor",
        is_active=bool(data.get("is_active", True)),
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    doctor = Doctor(
        user_id=user.id,
        department_id=int(department_id),
        specialization=specialization,
        qualification=(data.get("qualification") or "").strip() or "MBBS, MD",
        license_number=(data.get("license_number") or "").strip() or generate_code("LIC"),
        experience_years=int(data.get("experience_years") or 5),
        consultation_fee=float(data.get("consultation_fee") or 500),
        room_number=(data.get("room_number") or "").strip() or "OPD-101",
        bio=(data.get("bio") or "").strip() or None,
        avg_consultation_minutes=int(data.get("avg_consultation_minutes") or 15),
        is_available_today=bool(data.get("is_available_today", True)),
    )
    db.session.add(doctor)
    db.session.flush()

    # Default Mon-Sat 09:00-17:00 schedule if none supplied
    availabilities = data.get("availabilities") or [
        {"day_of_week": d, "start_time": "09:00", "end_time": "17:00", "slot_duration_minutes": 30, "is_active": True}
        for d in range(6)
    ]
    for av in availabilities:
        db.session.add(
            DoctorAvailability(
                doctor_id=doctor.id,
                day_of_week=int(av["day_of_week"]),
                start_time=av["start_time"],
                end_time=av["end_time"],
                slot_duration_minutes=int(av.get("slot_duration_minutes", 30)),
                is_active=bool(av.get("is_active", True)),
            )
        )

    log_audit(actor, "DOCTOR_CREATED", "doctor", doctor.id, f"Created doctor {full_name} ({email})")
    db.session.commit()
    return success_response(doctor.to_dict(include_availabilities=True), "Doctor created", 201)


@doctors_bp.put("/<int:doctor_id>")
@role_required("admin", "doctor")
def update_doctor(doctor_id):
    actor = get_current_user()
    doctor = db.session.get(Doctor, doctor_id)
    if not doctor:
        return error_response("Doctor not found.", 404)

    if actor.role == "doctor" and (not actor.doctor_profile or actor.doctor_profile.id != doctor.id):
        return error_response("You can only edit your own profile.", 403)

    data = request.get_json(silent=True) or {}
    if "full_name" in data and data["full_name"]:
        doctor.user.full_name = data["full_name"].strip()
    if "phone" in data:
        doctor.user.phone = (data["phone"] or "").strip() or None
    if actor.role == "admin":
        if "department_id" in data and data["department_id"]:
            doctor.department_id = int(data["department_id"])
        if "specialization" in data and data["specialization"]:
            doctor.specialization = data["specialization"].strip()
        if "is_active" in data:
            doctor.user.is_active = bool(data["is_active"])
        if "license_number" in data and data["license_number"]:
            doctor.license_number = data["license_number"].strip()

    for field in ["qualification", "room_number", "bio"]:
        if field in data:
            setattr(doctor, field, (data[field] or "").strip() or None)
    if "experience_years" in data:
        doctor.experience_years = int(data["experience_years"])
    if "consultation_fee" in data:
        doctor.consultation_fee = float(data["consultation_fee"])
    if "avg_consultation_minutes" in data:
        doctor.avg_consultation_minutes = max(5, int(data["avg_consultation_minutes"]))
        recalculate_doctor_queue(doctor.id, date.today())
    if "is_available_today" in data:
        doctor.is_available_today = bool(data["is_available_today"])

    log_audit(actor, "DOCTOR_UPDATED", "doctor", doctor.id, f"Updated profile for {doctor.user.full_name}")
    db.session.commit()
    return success_response(doctor.to_dict(include_availabilities=True), "Doctor profile updated")


@doctors_bp.get("/<int:doctor_id>/availability")
def get_doctor_availability(doctor_id):
    doctor = db.session.get(Doctor, doctor_id)
    if not doctor:
        return error_response("Doctor not found.", 404)
    avs = (
        DoctorAvailability.query.filter_by(doctor_id=doctor_id)
        .order_by(DoctorAvailability.day_of_week.asc(), DoctorAvailability.start_time.asc())
        .all()
    )
    return success_response([a.to_dict() for a in avs])


@doctors_bp.put("/<int:doctor_id>/availability")
@role_required("admin", "doctor")
def update_doctor_availability(doctor_id):
    actor = get_current_user()
    doctor = db.session.get(Doctor, doctor_id)
    if not doctor:
        return error_response("Doctor not found.", 404)

    if actor.role == "doctor" and (not actor.doctor_profile or actor.doctor_profile.id != doctor.id):
        return error_response("You can only manage your own schedule.", 403)

    data = request.get_json(silent=True) or {}
    windows = data.get("availabilities")
    if windows is None or not isinstance(windows, list):
        return error_response("'availabilities' list is required.", 400)

    DoctorAvailability.query.filter_by(doctor_id=doctor.id).delete()
    db.session.flush()

    for w in windows:
        day = int(w["day_of_week"])
        if day < 0 or day > 6:
            db.session.rollback()
            return error_response("day_of_week must be between 0 (Monday) and 6 (Sunday).", 400)
        start_time = w["start_time"].strip()
        end_time = w["end_time"].strip()
        if start_time >= end_time:
            db.session.rollback()
            return error_response(f"Invalid time window {start_time} - {end_time}.", 400)
        db.session.add(
            DoctorAvailability(
                doctor_id=doctor.id,
                day_of_week=day,
                start_time=start_time,
                end_time=end_time,
                slot_duration_minutes=int(w.get("slot_duration_minutes", 30)),
                is_active=bool(w.get("is_active", True)),
            )
        )

    create_notification(
        user_id=doctor.user_id,
        title="Schedule Updated",
        message="Your consultation schedule and working hours have been updated.",
        notif_type="system",
    )
    log_audit(actor, "DOCTOR_SCHEDULE_UPDATED", "doctor", doctor.id, f"Updated schedule for {doctor.user.full_name}")
    db.session.commit()
    return success_response(doctor.to_dict(include_availabilities=True), "Doctor schedule updated")


@doctors_bp.get("/me/dashboard")
@role_required("doctor")
def my_doctor_dashboard():
    user = get_current_user()
    doctor = user.doctor_profile
    if not doctor:
        return error_response("Doctor profile not found.", 404)

    today = date.today()
    todays_appointments = (
        Appointment.query.filter_by(doctor_id=doctor.id, appointment_date=today)
        .order_by(Appointment.start_time.asc())
        .all()
    )
    upcoming_appointments = (
        Appointment.query.filter(
            Appointment.doctor_id == doctor.id,
            Appointment.appointment_date > today,
            Appointment.status.in_(["Pending", "Confirmed"]),
        )
        .order_by(Appointment.appointment_date.asc(), Appointment.start_time.asc())
        .limit(10)
        .all()
    )
    completed_count = Appointment.query.filter_by(doctor_id=doctor.id, status="Completed").count()
    pending_count = Appointment.query.filter(
        Appointment.doctor_id == doctor.id,
        Appointment.status.in_(["Pending", "Confirmed", "Checked-In", "In Consultation"]),
    ).count()

    avg_wait = (
        db.session.query(func.avg(QueueEntry.estimated_wait_minutes))
        .filter(
            QueueEntry.doctor_id == doctor.id,
            QueueEntry.queue_date == today,
            QueueEntry.status.in_(["Waiting", "Called"]),
        )
        .scalar()
    )

    return success_response(
        {
            "doctor": doctor.to_dict(include_availabilities=True),
            "stats": {
                "todays_appointments": len(todays_appointments),
                "completed_consultations": completed_count,
                "pending_consultations": pending_count,
                "average_waiting_time": round(float(avg_wait or 0), 1),
            },
            "todays_appointments": [a.to_dict(include_clinical=True) for a in todays_appointments],
            "upcoming_appointments": [a.to_dict() for a in upcoming_appointments],
        }
    )


@doctors_bp.get("/me/patients")
@role_required("doctor")
def my_assigned_patients():
    user = get_current_user()
    doctor = user.doctor_profile
    if not doctor:
        return error_response("Doctor profile not found.", 404)

    patient_ids = [
        r[0]
        for r in db.session.query(Appointment.patient_id)
        .filter(Appointment.doctor_id == doctor.id)
        .distinct()
        .all()
    ]
    patients = Patient.query.filter(Patient.id.in_(patient_ids)).all() if patient_ids else []
    return success_response([p.to_dict() for p in patients])
