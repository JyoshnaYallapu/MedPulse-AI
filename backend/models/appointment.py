from datetime import datetime, timezone
from sqlalchemy import text
from extensions import db


class Appointment(db.Model):
    __tablename__ = "appointments"
    __table_args__ = (
        db.Index(
            "ix_unique_active_appointment_slot",
            "doctor_id",
            "appointment_date",
            "time_slot",
            unique=True,
            sqlite_where=text("status != 'Cancelled'"),
            postgresql_where=text("status != 'Cancelled'"),
        ),
    )

    id = db.Column(db.Integer, primary_key=True)
    appointment_code = db.Column(db.String(40), unique=True, nullable=False, index=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    department_id = db.Column(db.Integer, db.ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)

    appointment_date = db.Column(db.Date, nullable=False, index=True)
    time_slot = db.Column(db.String(40), nullable=False)
    start_time = db.Column(db.String(5), nullable=False)
    end_time = db.Column(db.String(5), nullable=False)

    # Pending, Confirmed, Checked-In, In Consultation, Completed, Cancelled, No-Show
    status = db.Column(db.String(30), nullable=False, default="Confirmed", index=True)
    visit_type = db.Column(db.String(30), nullable=False, default="In-Person")
    symptoms = db.Column(db.Text, nullable=True)
    consultation_notes = db.Column(db.Text, nullable=True)
    diagnosis = db.Column(db.Text, nullable=True)
    cancellation_reason = db.Column(db.Text, nullable=True)
    cancelled_by = db.Column(db.String(30), nullable=True)

    booked_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    checked_in_at = db.Column(db.DateTime(timezone=True), nullable=True)
    started_at = db.Column(db.DateTime(timezone=True), nullable=True)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    patient = db.relationship("Patient", back_populates="appointments")
    doctor = db.relationship("Doctor", back_populates="appointments")
    department = db.relationship("Department", back_populates="appointments")
    queue_entry = db.relationship("QueueEntry", back_populates="appointment", uselist=False, cascade="all, delete-orphan")
    prescription = db.relationship("Prescription", back_populates="appointment", uselist=False, cascade="all, delete-orphan")
    lab_tests = db.relationship("LabTest", back_populates="appointment", cascade="all, delete-orphan")
    medical_records = db.relationship("MedicalRecord", back_populates="appointment")

    def to_dict(self, include_clinical=False):
        data = {
            "id": self.id,
            "appointment_code": self.appointment_code,
            "patient_id": self.patient_id,
            "patient_name": self.patient.user.full_name if self.patient and self.patient.user else None,
            "patient_code": self.patient.patient_code if self.patient else None,
            "patient_phone": self.patient.user.phone if self.patient and self.patient.user else None,
            "patient_email": self.patient.user.email if self.patient and self.patient.user else None,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor.user.full_name if self.doctor and self.doctor.user else None,
            "doctor_specialization": self.doctor.specialization if self.doctor else None,
            "doctor_room": self.doctor.room_number if self.doctor else None,
            "consultation_fee": self.doctor.consultation_fee if self.doctor else None,
            "department_id": self.department_id,
            "department_name": self.department.name if self.department else None,
            "appointment_date": self.appointment_date.isoformat() if self.appointment_date else None,
            "time_slot": self.time_slot,
            "start_time": self.start_time,
            "end_time": self.end_time,
            "status": self.status,
            "visit_type": self.visit_type,
            "symptoms": self.symptoms,
            "consultation_notes": self.consultation_notes,
            "diagnosis": self.diagnosis,
            "cancellation_reason": self.cancellation_reason,
            "booked_at": self.booked_at.isoformat() if self.booked_at else None,
            "checked_in_at": self.checked_in_at.isoformat() if self.checked_in_at else None,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "queue_entry": self.queue_entry.to_dict() if self.queue_entry else None,
        }
        if include_clinical:
            data["prescription"] = self.prescription.to_dict() if self.prescription else None
            data["lab_tests"] = [lt.to_dict() for lt in self.lab_tests]
        return data
