from datetime import date, datetime, timedelta, timezone
from sqlalchemy.exc import IntegrityError
from extensions import db
from models.appointment import Appointment
from models.availability import DoctorAvailability
from models.doctor import Doctor
from models.patient import Patient
from services.audit_service import log_audit
from services.notification_service import create_notification
from services.queue_service import get_or_create_queue_entry, recalculate_doctor_queue, _serialize_queue_with_position
from utils.id_generator import generate_code
from utils.validators import parse_date


def _generate_slots_from_window(start_str: str, end_str: str, duration_minutes: int) -> list[dict]:
    fmt = "%H:%M"
    start_dt = datetime.strptime(start_str, fmt)
    end_dt = datetime.strptime(end_str, fmt)
    slots = []
    cur = start_dt
    step = timedelta(minutes=duration_minutes)
    while cur + step <= end_dt:
        nxt = cur + step
        s_str = cur.strftime(fmt)
        e_str = nxt.strftime(fmt)
        label = f"{cur.strftime('%I:%M %p')} - {nxt.strftime('%I:%M %p')}"
        slots.append(
            {
                "start_time": s_str,
                "end_time": e_str,
                "time_slot": label,
            }
        )
        cur = nxt
    return slots


def get_available_slots(doctor_id: int, target_date_str: str):
    target_date = parse_date(target_date_str)
    if not target_date:
        return None, "Invalid date format. Use YYYY-MM-DD."

    if target_date < date.today():
        return {"date": target_date.isoformat(), "slots": [], "message": "Cannot book appointments in the past."}, None

    doctor = db.session.get(Doctor, doctor_id)
    if not doctor or not doctor.user or not doctor.user.is_active:
        return None, "Doctor not found or inactive."

    day_of_week = target_date.weekday()
    windows = (
        DoctorAvailability.query.filter_by(doctor_id=doctor_id, day_of_week=day_of_week, is_active=True)
        .order_by(DoctorAvailability.start_time.asc())
        .all()
    )

    if not windows:
        return {
            "date": target_date.isoformat(),
            "doctor_id": doctor_id,
            "slots": [],
            "message": "Doctor has no consultation hours scheduled on this day.",
        }, None

    all_slots = []
    for win in windows:
        all_slots.extend(_generate_slots_from_window(win.start_time, win.end_time, win.slot_duration_minutes))

    booked_rows = (
        Appointment.query.filter(
            Appointment.doctor_id == doctor_id,
            Appointment.appointment_date == target_date,
            Appointment.status != "Cancelled",
        )
        .with_entities(Appointment.time_slot, Appointment.start_time)
        .all()
    )
    booked_times = {r[0] for r in booked_rows}
    booked_starts = {r[1] for r in booked_rows}

    now_local = datetime.now()
    is_today = target_date == date.today()

    enriched_slots = []
    for s in all_slots:
        is_booked = (s["time_slot"] in booked_times) or (s["start_time"] in booked_starts)
        is_past_time = False
        if is_today:
            slot_dt = datetime.combine(target_date, datetime.strptime(s["start_time"], "%H:%M").time())
            if slot_dt <= now_local:
                is_past_time = True
        enriched_slots.append(
            {
                **s,
                "is_available": (not is_booked) and (not is_past_time),
                "is_booked": is_booked,
                "is_past": is_past_time,
            }
        )

    return {
        "date": target_date.isoformat(),
        "doctor_id": doctor_id,
        "doctor_name": doctor.user.full_name,
        "slots": enriched_slots,
    }, None


def book_appointment(data: dict, actor_user):
    patient_id = data.get("patient_id")
    if actor_user.role == "patient":
        if not actor_user.patient_profile:
            return None, "Patient profile not found.", 400
        patient = actor_user.patient_profile
    elif actor_user.role == "admin" and patient_id:
        patient = db.session.get(Patient, int(patient_id))
        if not patient:
            return None, "Selected patient not found.", 404
    else:
        return None, "Valid patient account is required to book an appointment.", 403

    doctor_id = data.get("doctor_id")
    if not doctor_id:
        return None, "Doctor selection is required.", 400

    doctor = db.session.get(Doctor, int(doctor_id))
    if not doctor or not doctor.user or not doctor.user.is_active:
        return None, "Selected doctor is not available.", 404

    department_id = data.get("department_id") or doctor.department_id
    if int(department_id) != doctor.department_id:
        return None, "Selected doctor does not belong to the chosen department.", 400

    appt_date = parse_date(data.get("appointment_date"))
    if not appt_date:
        return None, "Valid appointment_date (YYYY-MM-DD) is required.", 400

    if appt_date < date.today():
        return None, "Appointments cannot be booked in the past.", 400

    time_slot = (data.get("time_slot") or "").strip()
    start_time = (data.get("start_time") or "").strip()
    end_time = (data.get("end_time") or "").strip()

    # Validate against doctor's real available slots
    slots_info, err = get_available_slots(doctor.id, appt_date.isoformat())
    if err:
        return None, err, 400

    matched_slot = None
    for s in slots_info["slots"]:
        if (time_slot and s["time_slot"] == time_slot) or (start_time and s["start_time"] == start_time):
            matched_slot = s
            break

    if not matched_slot:
        return None, "The selected time slot does not match the doctor's schedule.", 400

    if matched_slot["is_past"]:
        return None, "Cannot book a time slot that has already passed.", 400

    if matched_slot["is_booked"]:
        return None, "This time slot is already booked. Please choose another slot.", 409

    symptoms = (data.get("symptoms") or "").strip()
    if len(symptoms) < 3:
        return None, "Please describe your symptoms or reason for visit (min 3 characters).", 400

    visit_type = (data.get("visit_type") or "In-Person").strip()
    if visit_type not in ("In-Person", "Follow-Up", "Emergency"):
        visit_type = "In-Person"

    # Prevent patient from booking two overlapping active appointments at the same date & time
    patient_conflict = Appointment.query.filter(
        Appointment.patient_id == patient.id,
        Appointment.appointment_date == appt_date,
        Appointment.start_time == matched_slot["start_time"],
        Appointment.status != "Cancelled",
    ).first()
    if patient_conflict:
        return None, "You already have an appointment scheduled at this date and time.", 409

    appointment = Appointment(
        appointment_code=generate_code("APT"),
        patient_id=patient.id,
        doctor_id=doctor.id,
        department_id=doctor.department_id,
        appointment_date=appt_date,
        time_slot=matched_slot["time_slot"],
        start_time=matched_slot["start_time"],
        end_time=matched_slot["end_time"],
        status="Confirmed",
        visit_type=visit_type,
        symptoms=symptoms,
    )

    try:
        db.session.add(appointment)
        db.session.flush()

        # Auto-create queue entry for same-day bookings so patient immediately gets queue number & ETA
        if appt_date == date.today():
            priority = 1 if visit_type == "Emergency" else 0
            get_or_create_queue_entry(appointment, priority=priority)

        # Notify patient & doctor
        if patient.user_id:
            create_notification(
                user_id=patient.user_id,
                title="Appointment Confirmed",
                message=f"Your appointment ({appointment.appointment_code}) with {doctor.user.full_name} on {appt_date.isoformat()} at {appointment.time_slot} is confirmed.",
                notif_type="appointment",
                related_entity_type="appointment",
                related_entity_id=appointment.id,
            )
        if doctor.user_id:
            create_notification(
                user_id=doctor.user_id,
                title="New Appointment Scheduled",
                message=f"{patient.user.full_name} booked an appointment ({appointment.appointment_code}) on {appt_date.isoformat()} at {appointment.time_slot}.",
                notif_type="appointment",
                related_entity_type="appointment",
                related_entity_id=appointment.id,
            )

        log_audit(
            actor_user,
            "APPOINTMENT_BOOKED",
            "appointment",
            appointment.id,
            f"Booked {appointment.appointment_code} with {doctor.user.full_name} on {appt_date.isoformat()} {appointment.time_slot}",
        )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return None, "This time slot was just booked by another patient. Please choose another slot.", 409

    return appointment.to_dict(include_clinical=True), None, 201


def cancel_appointment(appointment_id: int, actor_user, reason: str = None):
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment:
        return None, "Appointment not found.", 404

    if actor_user.role == "patient":
        if not actor_user.patient_profile or appointment.patient_id != actor_user.patient_profile.id:
            return None, "You can only cancel your own appointments.", 403
        if appointment.status in ("Completed", "In Consultation", "Cancelled"):
            return None, f"Cannot cancel an appointment that is already {appointment.status}.", 400
    elif actor_user.role == "doctor":
        if not actor_user.doctor_profile or appointment.doctor_id != actor_user.doctor_profile.id:
            return None, "You can only cancel your assigned appointments.", 403
        if appointment.status in ("Completed", "Cancelled"):
            return None, f"Cannot cancel an appointment that is already {appointment.status}.", 400
    elif actor_user.role == "admin":
        if appointment.status in ("Completed", "Cancelled"):
            return None, f"Appointment is already {appointment.status}.", 400

    appointment.status = "Cancelled"
    appointment.cancellation_reason = (reason or "").strip() or f"Cancelled by {actor_user.role}"
    appointment.cancelled_by = actor_user.role

    if appointment.queue_entry and appointment.queue_entry.status not in ("Completed",):
        appointment.queue_entry.status = "Skipped"
        recalculate_doctor_queue(appointment.doctor_id, appointment.appointment_date)

    # Notifications
    if appointment.patient and appointment.patient.user_id:
        create_notification(
            user_id=appointment.patient.user_id,
            title="Appointment Cancelled",
            message=f"Appointment {appointment.appointment_code} on {appointment.appointment_date.isoformat()} ({appointment.time_slot}) was cancelled.",
            notif_type="appointment",
            related_entity_type="appointment",
            related_entity_id=appointment.id,
        )
    if appointment.doctor and appointment.doctor.user_id:
        create_notification(
            user_id=appointment.doctor.user_id,
            title="Appointment Cancelled",
            message=f"Appointment {appointment.appointment_code} with {appointment.patient.user.full_name} on {appointment.appointment_date.isoformat()} ({appointment.time_slot}) was cancelled.",
            notif_type="appointment",
            related_entity_type="appointment",
            related_entity_id=appointment.id,
        )

    log_audit(
        actor_user,
        "APPOINTMENT_CANCELLED",
        "appointment",
        appointment.id,
        f"Cancelled {appointment.appointment_code}: {appointment.cancellation_reason}",
    )
    db.session.commit()
    return appointment.to_dict(), None, 200


def reschedule_appointment(appointment_id: int, new_date_str: str, new_slot: str, actor_user):
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment:
        return None, "Appointment not found.", 404

    if actor_user.role == "patient":
        if not actor_user.patient_profile or appointment.patient_id != actor_user.patient_profile.id:
            return None, "You can only reschedule your own appointments.", 403
    elif actor_user.role == "doctor":
        if not actor_user.doctor_profile or appointment.doctor_id != actor_user.doctor_profile.id:
            return None, "You can only reschedule your assigned appointments.", 403

    if appointment.status in ("Completed", "Cancelled", "In Consultation"):
        return None, f"Cannot reschedule an appointment with status '{appointment.status}'.", 400

    new_date = parse_date(new_date_str)
    if not new_date or new_date < date.today():
        return None, "Please select a valid future or current date.", 400

    slots_info, err = get_available_slots(appointment.doctor_id, new_date.isoformat())
    if err:
        return None, err, 400

    matched = next(
        (s for s in slots_info["slots"] if s["time_slot"] == new_slot or s["start_time"] == new_slot),
        None,
    )
    if not matched or not matched["is_available"]:
        return None, "Selected time slot is not available.", 409

    old_date = appointment.appointment_date
    old_slot = appointment.time_slot

    appointment.appointment_date = new_date
    appointment.time_slot = matched["time_slot"]
    appointment.start_time = matched["start_time"]
    appointment.end_time = matched["end_time"]
    appointment.status = "Confirmed"

    try:
        db.session.flush()
        if appointment.queue_entry:
            db.session.delete(appointment.queue_entry)
            db.session.flush()
            recalculate_doctor_queue(appointment.doctor_id, old_date)

        if new_date == date.today():
            get_or_create_queue_entry(appointment)

        if appointment.patient and appointment.patient.user_id:
            create_notification(
                user_id=appointment.patient.user_id,
                title="Appointment Rescheduled",
                message=f"Appointment {appointment.appointment_code} moved from {old_date.isoformat()} ({old_slot}) to {new_date.isoformat()} ({matched['time_slot']}).",
                notif_type="appointment",
                related_entity_type="appointment",
                related_entity_id=appointment.id,
            )
        if appointment.doctor and appointment.doctor.user_id:
            create_notification(
                user_id=appointment.doctor.user_id,
                title="Appointment Rescheduled",
                message=f"Appointment {appointment.appointment_code} moved to {new_date.isoformat()} at {matched['time_slot']}.",
                notif_type="appointment",
                related_entity_type="appointment",
                related_entity_id=appointment.id,
            )

        log_audit(
            actor_user,
            "APPOINTMENT_RESCHEDULED",
            "appointment",
            appointment.id,
            f"Rescheduled {appointment.appointment_code} to {new_date.isoformat()} {matched['time_slot']}",
        )
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return None, "The target slot was booked concurrently. Please choose another slot.", 409

    return appointment.to_dict(), None, 200


def update_appointment_workflow_status(appointment_id: int, action: str, data: dict, actor_user):
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment:
        return None, "Appointment not found.", 404

    if actor_user.role == "doctor":
        if not actor_user.doctor_profile or appointment.doctor_id != actor_user.doctor_profile.id:
            return None, "You can only manage your assigned appointments.", 403

    now = datetime.now(timezone.utc)

    if action == "check_in":
        if appointment.status in ("Cancelled", "Completed", "No-Show"):
            return None, f"Cannot check in an appointment with status '{appointment.status}'.", 400
        appointment.status = "Checked-In"
        appointment.checked_in_at = appointment.checked_in_at or now
        priority = 1 if appointment.visit_type == "Emergency" else 0
        get_or_create_queue_entry(appointment, priority=priority)
    elif action == "start_consultation":
        if appointment.status in ("Cancelled", "Completed", "No-Show"):
            return None, f"Cannot start consultation for '{appointment.status}' appointment.", 400
        appointment.status = "In Consultation"
        appointment.checked_in_at = appointment.checked_in_at or now
        appointment.started_at = appointment.started_at or now
        entry = get_or_create_queue_entry(appointment)
        entry.status = "In consultation"
        entry.started_at = entry.started_at or now
        recalculate_doctor_queue(appointment.doctor_id, appointment.appointment_date)
    elif action == "complete":
        if appointment.status == "Cancelled":
            return None, "Cannot complete a cancelled appointment.", 400
        appointment.status = "Completed"
        appointment.started_at = appointment.started_at or now
        appointment.completed_at = now
        if data.get("consultation_notes") is not None:
            appointment.consultation_notes = data.get("consultation_notes")
        if data.get("diagnosis") is not None:
            appointment.diagnosis = data.get("diagnosis")
        if appointment.queue_entry:
            appointment.queue_entry.status = "Completed"
            appointment.queue_entry.completed_at = now
            recalculate_doctor_queue(appointment.doctor_id, appointment.appointment_date)
        if appointment.patient and appointment.patient.user_id:
            create_notification(
                user_id=appointment.patient.user_id,
                title="Consultation Completed",
                message=f"Your visit ({appointment.appointment_code}) with {appointment.doctor.user.full_name} is complete. View your notes and prescriptions in your portal.",
                notif_type="appointment",
                related_entity_type="appointment",
                related_entity_id=appointment.id,
            )
    elif action == "notes":
        if data.get("consultation_notes") is not None:
            appointment.consultation_notes = data.get("consultation_notes")
        if data.get("diagnosis") is not None:
            appointment.diagnosis = data.get("diagnosis")
    else:
        return None, "Unsupported workflow action.", 400

    log_audit(
        actor_user,
        f"APPOINTMENT_{action.upper()}",
        "appointment",
        appointment.id,
        f"Updated {appointment.appointment_code} via {action}",
    )
    db.session.commit()
    return appointment.to_dict(include_clinical=True), None, 200
