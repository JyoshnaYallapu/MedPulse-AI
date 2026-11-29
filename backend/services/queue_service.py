from datetime import date, datetime, timezone
from flask import current_app
from sqlalchemy import func
from extensions import db
from models.appointment import Appointment
from models.doctor import Doctor
from models.queue import QueueEntry
from services.notification_service import create_notification
from services.audit_service import log_audit


def _get_doctor_consult_minutes(doctor: Doctor) -> int:
    if doctor and doctor.avg_consultation_minutes and doctor.avg_consultation_minutes > 0:
        return doctor.avg_consultation_minutes
    return current_app.config.get("DEFAULT_CONSULTATION_MINUTES", 15)


def recalculate_doctor_queue(doctor_id: int, queue_date: date):
    doctor = db.session.get(Doctor, doctor_id)
    consult_mins = _get_doctor_consult_minutes(doctor)

    entries = (
        QueueEntry.query.filter_by(doctor_id=doctor_id, queue_date=queue_date)
        .order_by(QueueEntry.priority.desc(), QueueEntry.queue_number.asc())
        .all()
    )

    has_in_consultation = any(e.status == "In consultation" for e in entries)
    waiting_position = 0

    for entry in entries:
        if entry.status in ("Completed", "Skipped"):
            entry.estimated_wait_minutes = 0
        elif entry.status in ("Called", "In consultation"):
            entry.estimated_wait_minutes = 0
        elif entry.status == "Waiting":
            ahead_count = waiting_position + (1 if has_in_consultation else 0)
            entry.estimated_wait_minutes = ahead_count * consult_mins
            waiting_position += 1

    return entries


def get_or_create_queue_entry(appointment: Appointment, priority: int = 0) -> QueueEntry:
    existing = QueueEntry.query.filter_by(appointment_id=appointment.id).first()
    if existing:
        if existing.status == "Skipped":
            existing.status = "Waiting"
        recalculate_doctor_queue(appointment.doctor_id, appointment.appointment_date)
        return existing

    max_num = (
        db.session.query(func.max(QueueEntry.queue_number))
        .filter_by(doctor_id=appointment.doctor_id, queue_date=appointment.appointment_date)
        .scalar()
    ) or 0

    next_num = max_num + 1
    dept_code = (appointment.department.code if appointment.department else "OPD")[:3].upper()
    token_display = f"{dept_code}-{next_num:03d}"

    entry = QueueEntry(
        appointment_id=appointment.id,
        doctor_id=appointment.doctor_id,
        patient_id=appointment.patient_id,
        queue_date=appointment.appointment_date,
        queue_number=next_num,
        token_display=token_display,
        status="Waiting",
        priority=priority,
        estimated_wait_minutes=0,
    )
    db.session.add(entry)
    db.session.flush()
    recalculate_doctor_queue(appointment.doctor_id, appointment.appointment_date)
    return entry


def check_in_appointment(appointment_id: int, actor_user):
    appointment = db.session.get(Appointment, appointment_id)
    if not appointment:
        return None, "Appointment not found."
    if appointment.status in ("Cancelled", "Completed", "No-Show"):
        return None, f"Cannot check in an appointment with status '{appointment.status}'."

    if actor_user.role == "patient":
        if not actor_user.patient_profile or appointment.patient_id != actor_user.patient_profile.id:
            return None, "You can only check in to your own appointment."
    elif actor_user.role == "doctor":
        if not actor_user.doctor_profile or appointment.doctor_id != actor_user.doctor_profile.id:
            return None, "You can only check in appointments assigned to you."

    if appointment.status in ("Pending", "Confirmed"):
        appointment.status = "Checked-In"
        appointment.checked_in_at = datetime.now(timezone.utc)

    priority = 1 if appointment.visit_type == "Emergency" else 0
    entry = get_or_create_queue_entry(appointment, priority=priority)
    recalculate_doctor_queue(appointment.doctor_id, appointment.appointment_date)

    log_audit(
        actor_user,
        "QUEUE_CHECK_IN",
        "queue_entry",
        entry.id,
        f"Patient checked in for {appointment.appointment_code}, Token {entry.token_display}",
    )
    db.session.commit()
    return _serialize_queue_with_position(entry), None


def call_next_patient(doctor_id: int, queue_date: date, actor_user):
    if actor_user.role == "doctor":
        if not actor_user.doctor_profile or actor_user.doctor_profile.id != doctor_id:
            return None, "You can only manage your own queue."

    # Check if someone is already Called or In consultation
    active = QueueEntry.query.filter(
        QueueEntry.doctor_id == doctor_id,
        QueueEntry.queue_date == queue_date,
        QueueEntry.status.in_(["In consultation"]),
    ).first()
    if active:
        return None, f"Patient {active.token_display} is currently in consultation. Complete or skip them first."

    # Mark any previously 'Called' but unstarted as 'Waiting' or proceed if calling next waiting
    next_entry = (
        QueueEntry.query.filter_by(doctor_id=doctor_id, queue_date=queue_date, status="Waiting")
        .order_by(QueueEntry.priority.desc(), QueueEntry.queue_number.asc())
        .first()
    )
    if not next_entry:
        return None, "No waiting patients in queue for this date."

    next_entry.status = "Called"
    next_entry.called_at = datetime.now(timezone.utc)
    if next_entry.appointment and next_entry.appointment.status in ("Pending", "Confirmed"):
        next_entry.appointment.status = "Checked-In"
        next_entry.appointment.checked_in_at = next_entry.appointment.checked_in_at or datetime.now(timezone.utc)

    recalculate_doctor_queue(doctor_id, queue_date)

    if next_entry.patient and next_entry.patient.user_id:
        doc_name = next_entry.doctor.user.full_name if next_entry.doctor and next_entry.doctor.user else "your doctor"
        room = next_entry.doctor.room_number if next_entry.doctor and next_entry.doctor.room_number else "consultation room"
        create_notification(
            user_id=next_entry.patient.user_id,
            title="Your Queue Number Is Called!",
            message=f"Token {next_entry.token_display}: Please proceed to {room} for your consultation with {doc_name}.",
            notif_type="queue",
            related_entity_type="appointment",
            related_entity_id=next_entry.appointment_id,
        )

    log_audit(
        actor_user,
        "QUEUE_CALL_NEXT",
        "queue_entry",
        next_entry.id,
        f"Called token {next_entry.token_display} for doctor #{doctor_id}",
    )
    db.session.commit()
    return _serialize_queue_with_position(next_entry), None


def update_queue_entry_status(entry_id: int, target_status: str, actor_user):
    entry = db.session.get(QueueEntry, entry_id)
    if not entry:
        return None, "Queue entry not found."

    if actor_user.role == "doctor":
        if not actor_user.doctor_profile or entry.doctor_id != actor_user.doctor_profile.id:
            return None, "You can only manage your own queue."

    now = datetime.now(timezone.utc)

    if target_status == "Called":
        entry.status = "Called"
        entry.called_at = now
        if entry.patient and entry.patient.user_id:
            doc_name = entry.doctor.user.full_name if entry.doctor and entry.doctor.user else "your doctor"
            create_notification(
                user_id=entry.patient.user_id,
                title="Queue Token Called",
                message=f"Token {entry.token_display} is being called by {doc_name}.",
                notif_type="queue",
                related_entity_type="appointment",
                related_entity_id=entry.appointment_id,
            )
    elif target_status == "In consultation":
        # Ensure no other active consultation for this doctor on this date
        other_active = QueueEntry.query.filter(
            QueueEntry.doctor_id == entry.doctor_id,
            QueueEntry.queue_date == entry.queue_date,
            QueueEntry.id != entry.id,
            QueueEntry.status == "In consultation",
        ).first()
        if other_active:
            return None, f"Token {other_active.token_display} is already in consultation."
        entry.status = "In consultation"
        entry.started_at = entry.started_at or now
        if entry.appointment:
            entry.appointment.status = "In Consultation"
            entry.appointment.started_at = entry.appointment.started_at or now
    elif target_status == "Completed":
        entry.status = "Completed"
        entry.completed_at = now
        if entry.appointment:
            entry.appointment.status = "Completed"
            entry.appointment.completed_at = entry.appointment.completed_at or now
            if entry.patient and entry.patient.user_id:
                create_notification(
                    user_id=entry.patient.user_id,
                    title="Consultation Completed",
                    message=f"Your consultation ({entry.appointment.appointment_code}) has been completed.",
                    notif_type="appointment",
                    related_entity_type="appointment",
                    related_entity_id=entry.appointment_id,
                )
    elif target_status == "Skipped":
        entry.status = "Skipped"
    elif target_status == "Waiting":
        entry.status = "Waiting"
    else:
        return None, f"Invalid queue status: {target_status}"

    recalculate_doctor_queue(entry.doctor_id, entry.queue_date)
    log_audit(
        actor_user,
        f"QUEUE_STATUS_{target_status.upper().replace(' ', '_')}",
        "queue_entry",
        entry.id,
        f"Queue entry {entry.token_display} changed to {target_status}",
    )
    db.session.commit()
    return _serialize_queue_with_position(entry), None


def _serialize_queue_with_position(entry: QueueEntry) -> dict:
    data = entry.to_dict()
    if entry.status in ("Waiting", "Called"):
        ahead = QueueEntry.query.filter(
            QueueEntry.doctor_id == entry.doctor_id,
            QueueEntry.queue_date == entry.queue_date,
            QueueEntry.status.in_(["Waiting", "Called", "In consultation"]),
            QueueEntry.id != entry.id,
            (QueueEntry.priority > entry.priority)
            | ((QueueEntry.priority == entry.priority) & (QueueEntry.queue_number < entry.queue_number)),
        ).count()
        data["position_in_queue"] = ahead + 1
        data["patients_ahead"] = ahead
    elif entry.status == "In consultation":
        data["position_in_queue"] = 0
        data["patients_ahead"] = 0
    else:
        data["position_in_queue"] = None
        data["patients_ahead"] = 0
    data["doctor_available"] = entry.doctor.is_available_today if entry.doctor else True
    return data


def get_queue_board(doctor_id: int = None, queue_date: date = None, status: str = None):
    target_date = queue_date or date.today()
    query = QueueEntry.query.filter_by(queue_date=target_date)
    if doctor_id:
        query = query.filter_by(doctor_id=doctor_id)
    if status:
        query = query.filter_by(status=status)

    entries = query.order_by(QueueEntry.doctor_id.asc(), QueueEntry.priority.desc(), QueueEntry.queue_number.asc()).all()
    return [_serialize_queue_with_position(e) for e in entries]
