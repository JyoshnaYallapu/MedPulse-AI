import json
from datetime import datetime, timezone
from extensions import db


class Prescription(db.Model):
    __tablename__ = "prescriptions"

    id = db.Column(db.Integer, primary_key=True)
    prescription_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, nullable=False)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    diagnosis = db.Column(db.Text, nullable=False)
    notes = db.Column(db.Text, nullable=True)
    follow_up_date = db.Column(db.Date, nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    appointment = db.relationship("Appointment", back_populates="prescription")
    patient = db.relationship("Patient", back_populates="prescriptions")
    doctor = db.relationship("Doctor")
    items = db.relationship("PrescriptionItem", back_populates="prescription", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "prescription_code": self.prescription_code,
            "appointment_id": self.appointment_id,
            "appointment_code": self.appointment.appointment_code if self.appointment else None,
            "patient_id": self.patient_id,
            "patient_name": self.patient.user.full_name if self.patient and self.patient.user else None,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor.user.full_name if self.doctor and self.doctor.user else None,
            "department_name": self.doctor.department.name if self.doctor and self.doctor.department else None,
            "diagnosis": self.diagnosis,
            "notes": self.notes,
            "follow_up_date": self.follow_up_date.isoformat() if self.follow_up_date else None,
            "items": [item.to_dict() for item in self.items],
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class PrescriptionItem(db.Model):
    __tablename__ = "prescription_items"

    id = db.Column(db.Integer, primary_key=True)
    prescription_id = db.Column(db.Integer, db.ForeignKey("prescriptions.id", ondelete="CASCADE"), nullable=False, index=True)
    medication_name = db.Column(db.String(150), nullable=False)
    dosage = db.Column(db.String(80), nullable=False)
    frequency = db.Column(db.String(80), nullable=False)
    duration = db.Column(db.String(80), nullable=False)
    instructions = db.Column(db.Text, nullable=True)

    prescription = db.relationship("Prescription", back_populates="items")

    def to_dict(self):
        return {
            "id": self.id,
            "medication_name": self.medication_name,
            "dosage": self.dosage,
            "frequency": self.frequency,
            "duration": self.duration,
            "instructions": self.instructions,
        }


class MedicalRecord(db.Model):
    __tablename__ = "medical_records"

    id = db.Column(db.Integer, primary_key=True)
    record_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True, index=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointments.id", ondelete="SET NULL"), nullable=True)
    record_type = db.Column(db.String(50), nullable=False, default="Consultation")
    title = db.Column(db.String(200), nullable=False)
    summary = db.Column(db.Text, nullable=False)
    vitals_json = db.Column(db.Text, nullable=True)
    recorded_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))

    patient = db.relationship("Patient", back_populates="medical_records")
    doctor = db.relationship("Doctor")
    appointment = db.relationship("Appointment", back_populates="medical_records")

    def to_dict(self):
        vitals = None
        if self.vitals_json:
            try:
                vitals = json.loads(self.vitals_json)
            except ValueError:
                vitals = None
        return {
            "id": self.id,
            "record_code": self.record_code,
            "patient_id": self.patient_id,
            "patient_name": self.patient.user.full_name if self.patient and self.patient.user else None,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor.user.full_name if self.doctor and self.doctor.user else None,
            "appointment_id": self.appointment_id,
            "record_type": self.record_type,
            "title": self.title,
            "summary": self.summary,
            "vitals": vitals,
            "recorded_at": self.recorded_at.isoformat() if self.recorded_at else None,
        }


class LabTest(db.Model):
    __tablename__ = "lab_tests"

    id = db.Column(db.Integer, primary_key=True)
    test_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id", ondelete="SET NULL"), nullable=True, index=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointments.id", ondelete="CASCADE"), nullable=True, index=True)
    test_name = db.Column(db.String(150), nullable=False)
    category = db.Column(db.String(80), nullable=False, default="Pathology")
    status = db.Column(db.String(30), nullable=False, default="Requested")  # Requested, Sample Collected, In Progress, Completed
    priority = db.Column(db.String(20), nullable=False, default="Routine")  # Routine, Urgent
    result_summary = db.Column(db.Text, nullable=True)
    result_value = db.Column(db.String(120), nullable=True)
    reference_range = db.Column(db.String(120), nullable=True)
    notes = db.Column(db.Text, nullable=True)
    requested_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    patient = db.relationship("Patient", back_populates="lab_tests")
    doctor = db.relationship("Doctor")
    appointment = db.relationship("Appointment", back_populates="lab_tests")

    def to_dict(self):
        return {
            "id": self.id,
            "test_code": self.test_code,
            "patient_id": self.patient_id,
            "patient_name": self.patient.user.full_name if self.patient and self.patient.user else None,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor.user.full_name if self.doctor and self.doctor.user else None,
            "appointment_id": self.appointment_id,
            "test_name": self.test_name,
            "category": self.category,
            "status": self.status,
            "priority": self.priority,
            "result_summary": self.result_summary,
            "result_value": self.result_value,
            "reference_range": self.reference_range,
            "notes": self.notes,
            "requested_at": self.requested_at.isoformat() if self.requested_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }
