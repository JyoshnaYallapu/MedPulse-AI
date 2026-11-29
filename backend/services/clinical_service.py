import json
from datetime import datetime, timezone
from extensions import db
from models.appointment import Appointment
from models.clinical import LabTest, MedicalRecord, Prescription, PrescriptionItem
from services.audit_service import log_audit
from services.notification_service import create_notification
from utils.id_generator import generate_code
from utils.validators import parse_date


def create_prescription(data: dict, actor_user):
    if actor_user.role != "doctor" or not actor_user.doctor_profile:
        return None, "Only doctors can create prescriptions.", 403

    doctor = actor_user.doctor_profile
    appointment_id = data.get("appointment_id")
    if not appointment_id:
        return None, "appointment_id is required.", 400

    appointment = db.session.get(Appointment, int(appointment_id))
    if not appointment:
        return None, "Appointment not found.", 404
    if appointment.doctor_id != doctor.id:
        return None, "You can only prescribe for your own assigned appointments.", 403

    diagnosis = (data.get("diagnosis") or "").strip()
    if not diagnosis:
        return None, "Diagnosis is required.", 400

    items_data = data.get("items") or []
    if not items_data:
        return None, "At least one medication item is required.", 400

    follow_up_date = parse_date(data.get("follow_up_date")) if data.get("follow_up_date") else None

    existing = Prescription.query.filter_by(appointment_id=appointment.id).first()
    if existing:
        existing.diagnosis = diagnosis
        existing.notes = (data.get("notes") or "").strip() or None
        existing.follow_up_date = follow_up_date
        existing.items.clear()
        prescription = existing
    else:
        prescription = Prescription(
            prescription_code=generate_code("RX"),
            appointment_id=appointment.id,
            patient_id=appointment.patient_id,
            doctor_id=doctor.id,
            diagnosis=diagnosis,
            notes=(data.get("notes") or "").strip() or None,
            follow_up_date=follow_up_date,
        )
        db.session.add(prescription)

    db.session.flush()

    for item in items_data:
        med_name = (item.get("medication_name") or "").strip()
        dosage = (item.get("dosage") or "").strip()
        frequency = (item.get("frequency") or "").strip()
        duration = (item.get("duration") or "").strip()
        if not (med_name and dosage and frequency and duration):
            db.session.rollback()
            return None, "Each medication requires medication_name, dosage, frequency, and duration.", 400
        db.session.add(
            PrescriptionItem(
                prescription_id=prescription.id,
                medication_name=med_name,
                dosage=dosage,
                frequency=frequency,
                duration=duration,
                instructions=(item.get("instructions") or "").strip() or None,
            )
        )

    appointment.diagnosis = diagnosis
    if appointment.patient and appointment.patient.user_id:
        create_notification(
            user_id=appointment.patient.user_id,
            title="New Prescription Issued",
            message=f"{doctor.user.full_name} issued prescription {prescription.prescription_code} for your appointment {appointment.appointment_code}.",
            notif_type="clinical",
            related_entity_type="prescription",
            related_entity_id=prescription.id,
        )

    log_audit(
        actor_user,
        "PRESCRIPTION_CREATED",
        "prescription",
        prescription.id,
        f"Prescription {prescription.prescription_code} for appointment {appointment.appointment_code}",
    )
    db.session.commit()
    return prescription.to_dict(), None, 201


def create_medical_record(data: dict, actor_user):
    if actor_user.role not in ("doctor", "admin"):
        return None, "Unauthorized to create medical records.", 403

    patient_id = data.get("patient_id")
    appointment_id = data.get("appointment_id")
    doctor_id = actor_user.doctor_profile.id if actor_user.role == "doctor" and actor_user.doctor_profile else data.get("doctor_id")

    if appointment_id:
        appt = db.session.get(Appointment, int(appointment_id))
        if not appt:
            return None, "Appointment not found.", 404
        if actor_user.role == "doctor" and appt.doctor_id != doctor_id:
            return None, "You can only create records for your assigned appointments.", 403
        patient_id = appt.patient_id

    if not patient_id:
        return None, "patient_id is required.", 400

    if actor_user.role == "doctor" and not appointment_id:
        has_assigned = Appointment.query.filter_by(doctor_id=doctor_id, patient_id=int(patient_id)).first()
        if not has_assigned:
            return None, "You can only create medical records for patients assigned to you.", 403

    title = (data.get("title") or "").strip()
    summary = (data.get("summary") or "").strip()
    if not title or not summary:
        return None, "title and summary are required.", 400

    vitals = data.get("vitals")
    record = MedicalRecord(
        record_code=generate_code("REC"),
        patient_id=int(patient_id),
        doctor_id=doctor_id,
        appointment_id=int(appointment_id) if appointment_id else None,
        record_type=(data.get("record_type") or "Consultation").strip(),
        title=title,
        summary=summary,
        vitals_json=json.dumps(vitals) if vitals else None,
    )
    db.session.add(record)
    db.session.flush()

    log_audit(actor_user, "MEDICAL_RECORD_CREATED", "medical_record", record.id, f"Created {record.record_code}")
    db.session.commit()
    return record.to_dict(), None, 201


def request_lab_test(data: dict, actor_user):
    if actor_user.role not in ("doctor", "admin"):
        return None, "Only doctors or admins can request lab tests.", 403

    doctor_id = actor_user.doctor_profile.id if actor_user.role == "doctor" and actor_user.doctor_profile else data.get("doctor_id")
    appointment_id = data.get("appointment_id")
    patient_id = data.get("patient_id")

    if appointment_id:
        appt = db.session.get(Appointment, int(appointment_id))
        if not appt:
            return None, "Appointment not found.", 404
        if actor_user.role == "doctor" and appt.doctor_id != doctor_id:
            return None, "You can only request lab tests for your own assigned appointments.", 403
        patient_id = appt.patient_id

    if not patient_id:
        return None, "patient_id or appointment_id is required.", 400

    test_name = (data.get("test_name") or "").strip()
    if not test_name:
        return None, "test_name is required.", 400

    lab = LabTest(
        test_code=generate_code("LAB"),
        patient_id=int(patient_id),
        doctor_id=doctor_id,
        appointment_id=int(appointment_id) if appointment_id else None,
        test_name=test_name,
        category=(data.get("category") or "Pathology").strip(),
        priority=(data.get("priority") or "Routine").strip(),
        status="Requested",
        notes=(data.get("notes") or "").strip() or None,
    )
    db.session.add(lab)
    db.session.flush()

    if lab.patient and lab.patient.user_id:
        create_notification(
            user_id=lab.patient.user_id,
            title="Lab Test Requested",
            message=f"Lab test '{test_name}' ({lab.test_code}) has been ordered for you.",
            notif_type="clinical",
            related_entity_type="lab_test",
            related_entity_id=lab.id,
        )

    log_audit(actor_user, "LAB_TEST_REQUESTED", "lab_test", lab.id, f"Requested {test_name} ({lab.test_code})")
    db.session.commit()
    return lab.to_dict(), None, 201


def update_lab_test_result(test_id: int, data: dict, actor_user):
    if actor_user.role not in ("doctor", "admin"):
        return None, "Unauthorized.", 403

    lab = db.session.get(LabTest, test_id)
    if not lab:
        return None, "Lab test not found.", 404

    if actor_user.role == "doctor" and actor_user.doctor_profile and lab.doctor_id != actor_user.doctor_profile.id:
        return None, "You can only update lab tests you requested.", 403

    if data.get("status"):
        lab.status = data["status"]
    if data.get("result_summary") is not None:
        lab.result_summary = data["result_summary"]
    if data.get("result_value") is not None:
        lab.result_value = data["result_value"]
    if data.get("reference_range") is not None:
        lab.reference_range = data["reference_range"]
    if data.get("notes") is not None:
        lab.notes = data["notes"]

    if lab.status == "Completed" and not lab.completed_at:
        lab.completed_at = datetime.now(timezone.utc)
        if lab.patient and lab.patient.user_id:
            create_notification(
                user_id=lab.patient.user_id,
                title="Lab Report Ready",
                message=f"Your results for '{lab.test_name}' ({lab.test_code}) are now available.",
                notif_type="clinical",
                related_entity_type="lab_test",
                related_entity_id=lab.id,
            )

    log_audit(actor_user, "LAB_TEST_UPDATED", "lab_test", lab.id, f"Updated lab test {lab.test_code} to {lab.status}")
    db.session.commit()
    return lab.to_dict(), None, 200
