from flask import Blueprint, request
from extensions import db
from middleware.auth import get_current_user, role_required
from models.appointment import Appointment
from models.doctor import Doctor
from models.patient import Patient
from models.user import User
from services.appointment_service import (
    book_appointment,
    cancel_appointment,
    reschedule_appointment,
    update_appointment_workflow_status,
)
from services.queue_service import _serialize_queue_with_position
from utils.pagination import paginate_query
from utils.response import error_response, success_response
from utils.validators import parse_date

appointments_bp = Blueprint("appointments", __name__, url_prefix="/api/appointments")


@appointments_bp.get("")
@role_required("patient", "doctor", "admin")
def list_appointments():
    user = get_current_user()
    query = Appointment.query

    if user.role == "patient":
        if not user.patient_profile:
            return error_response("Patient profile not found.", 404)
        query = query.filter(Appointment.patient_id == user.patient_profile.id)
    elif user.role == "doctor":
        if not user.doctor_profile:
            return error_response("Doctor profile not found.", 404)
        query = query.filter(Appointment.doctor_id == user.doctor_profile.id)
    else:
        doctor_id = request.args.get("doctor_id", type=int)
        department_id = request.args.get("department_id", type=int)
        patient_id = request.args.get("patient_id", type=int)
        if doctor_id:
            query = query.filter(Appointment.doctor_id == doctor_id)
        if department_id:
            query = query.filter(Appointment.department_id == department_id)
        if patient_id:
            query = query.filter(Appointment.patient_id == patient_id)

    status = (request.args.get("status") or "").strip()
    if status:
        query = query.filter(Appointment.status == status)

    date_str = (request.args.get("date") or "").strip()
    if date_str:
        parsed = parse_date(date_str)
        if parsed:
            query = query.filter(Appointment.appointment_date == parsed)

    search = (request.args.get("search") or "").strip().lower()
    if search:
        like_term = f"%{search}%"
        query = (
            query.join(Patient, Appointment.patient_id == Patient.id)
            .join(User, Patient.user_id == User.id)
            .filter(
                (Appointment.appointment_code.ilike(like_term))
                | (User.full_name.ilike(like_term))
                | (Appointment.symptoms.ilike(like_term))
            )
        )

    query = query.order_by(Appointment.appointment_date.desc(), Appointment.start_time.asc())
    if request.args.get("paginate") == "true":
        items, meta = paginate_query(query)
        return success_response([a.to_dict(include_clinical=True) for a in items], meta=meta)

    return success_response([a.to_dict(include_clinical=True) for a in query.all()])


@appointments_bp.post("")
@role_required("patient", "admin")
def create_appointment():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    appt, err, status_code = book_appointment(data, user)
    if err:
        return error_response(err, status_code)
    return success_response(appt, "Appointment booked successfully", status_code)


@appointments_bp.get("/<int:appointment_id>")
@role_required("patient", "doctor", "admin")
def get_appointment(appointment_id):
    user = get_current_user()
    appt = db.session.get(Appointment, appointment_id)
    if not appt:
        return error_response("Appointment not found.", 404)

    if user.role == "patient" and (not user.patient_profile or appt.patient_id != user.patient_profile.id):
        return error_response("Unauthorized.", 403)
    if user.role == "doctor" and (not user.doctor_profile or appt.doctor_id != user.doctor_profile.id):
        return error_response("Unauthorized.", 403)

    payload = appt.to_dict(include_clinical=True)
    if appt.queue_entry:
        payload["queue_entry"] = _serialize_queue_with_position(appt.queue_entry)
    return success_response(payload)


@appointments_bp.post("/<int:appointment_id>/cancel")
@role_required("patient", "doctor", "admin")
def cancel_appt(appointment_id):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    appt, err, code = cancel_appointment(appointment_id, user, reason=data.get("reason"))
    if err:
        return error_response(err, code)
    return success_response(appt, "Appointment cancelled successfully", code)


@appointments_bp.post("/<int:appointment_id>/reschedule")
@role_required("patient", "doctor", "admin")
def reschedule_appt(appointment_id):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    new_date = data.get("appointment_date")
    new_slot = data.get("time_slot") or data.get("start_time")
    if not new_date or not new_slot:
        return error_response("appointment_date and time_slot are required.", 400)
    appt, err, code = reschedule_appointment(appointment_id, new_date, new_slot, user)
    if err:
        return error_response(err, code)
    return success_response(appt, "Appointment rescheduled successfully", code)


@appointments_bp.post("/<int:appointment_id>/workflow")
@role_required("doctor", "admin")
def workflow_appt(appointment_id):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    action = (data.get("action") or "").strip()
    if not action:
        return error_response("action is required (check_in, start_consultation, complete, notes).", 400)
    appt, err, code = update_appointment_workflow_status(appointment_id, action, data, user)
    if err:
        return error_response(err, code)
    return success_response(appt, f"Appointment updated ({action})", code)
