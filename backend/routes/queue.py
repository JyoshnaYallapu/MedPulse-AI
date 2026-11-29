from datetime import date
from flask import Blueprint, request
from middleware.auth import get_current_user, role_required
from services.queue_service import (
    call_next_patient,
    check_in_appointment,
    get_queue_board,
    update_queue_entry_status,
)
from utils.response import error_response, success_response
from utils.validators import parse_date

queue_bp = Blueprint("queue", __name__, url_prefix="/api/queue")


@queue_bp.get("")
@role_required("patient", "doctor", "admin")
def list_queue():
    user = get_current_user()
    date_str = request.args.get("date")
    target_date = parse_date(date_str) if date_str else date.today()
    status = (request.args.get("status") or "").strip() or None
    doctor_id = request.args.get("doctor_id", type=int)

    if user.role == "doctor" and user.doctor_profile:
        doctor_id = user.doctor_profile.id

    entries = get_queue_board(doctor_id=doctor_id, queue_date=target_date, status=status)
    if user.role == "patient" and user.patient_profile:
        entries = [e for e in entries if e["patient_id"] == user.patient_profile.id]

    return success_response(entries)


@queue_bp.post("/check-in/<int:appointment_id>")
@role_required("patient", "doctor", "admin")
def check_in(appointment_id):
    user = get_current_user()
    entry, err = check_in_appointment(appointment_id, user)
    if err:
        return error_response(err, 400)
    return success_response(entry, "Checked in to live queue")


@queue_bp.post("/call-next")
@role_required("doctor", "admin")
def call_next():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    doctor_id = data.get("doctor_id")
    if user.role == "doctor" and user.doctor_profile:
        doctor_id = user.doctor_profile.id
    if not doctor_id:
        return error_response("doctor_id is required.", 400)

    target_date = parse_date(data.get("date")) if data.get("date") else date.today()
    entry, err = call_next_patient(int(doctor_id), target_date, user)
    if err:
        return error_response(err, 400)
    return success_response(entry, f"Called token {entry['token_display']}")


@queue_bp.patch("/<int:entry_id>/status")
@role_required("doctor", "admin")
def change_queue_status(entry_id):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    target_status = (data.get("status") or "").strip()
    if not target_status:
        return error_response("status is required.", 400)
    entry, err = update_queue_entry_status(entry_id, target_status, user)
    if err:
        return error_response(err, 400)
    return success_response(entry, f"Queue status updated to {target_status}")
