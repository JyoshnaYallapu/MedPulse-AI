from datetime import datetime, timezone
from extensions import db


class QueueEntry(db.Model):
    __tablename__ = "queue_entries"
    __table_args__ = (
        db.UniqueConstraint("doctor_id", "queue_date", "queue_number", name="uq_doctor_date_queue_num"),
    )

    id = db.Column(db.Integer, primary_key=True)
    appointment_id = db.Column(db.Integer, db.ForeignKey("appointments.id", ondelete="CASCADE"), unique=True, nullable=False)
    doctor_id = db.Column(db.Integer, db.ForeignKey("doctors.id", ondelete="CASCADE"), nullable=False, index=True)
    patient_id = db.Column(db.Integer, db.ForeignKey("patients.id", ondelete="CASCADE"), nullable=False, index=True)
    queue_date = db.Column(db.Date, nullable=False, index=True)
    queue_number = db.Column(db.Integer, nullable=False)
    token_display = db.Column(db.String(20), nullable=False)
    # Waiting, Called, In consultation, Completed, Skipped
    status = db.Column(db.String(30), nullable=False, default="Waiting", index=True)
    priority = db.Column(db.Integer, nullable=False, default=0)
    estimated_wait_minutes = db.Column(db.Integer, nullable=False, default=15)
    called_at = db.Column(db.DateTime(timezone=True), nullable=True)
    started_at = db.Column(db.DateTime(timezone=True), nullable=True)
    completed_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    appointment = db.relationship("Appointment", back_populates="queue_entry")
    doctor = db.relationship("Doctor")
    patient = db.relationship("Patient")

    def to_dict(self):
        return {
            "id": self.id,
            "appointment_id": self.appointment_id,
            "appointment_code": self.appointment.appointment_code if self.appointment else None,
            "time_slot": self.appointment.time_slot if self.appointment else None,
            "doctor_id": self.doctor_id,
            "doctor_name": self.doctor.user.full_name if self.doctor and self.doctor.user else None,
            "department_name": self.doctor.department.name if self.doctor and self.doctor.department else None,
            "room_number": self.doctor.room_number if self.doctor else None,
            "patient_id": self.patient_id,
            "patient_name": self.patient.user.full_name if self.patient and self.patient.user else None,
            "patient_code": self.patient.patient_code if self.patient else None,
            "queue_date": self.queue_date.isoformat() if self.queue_date else None,
            "queue_number": self.queue_number,
            "token_display": self.token_display,
            "status": self.status,
            "priority": self.priority,
            "estimated_wait_minutes": self.estimated_wait_minutes,
            "called_at": self.called_at.isoformat() if self.called_at else None,
            "started_at": self.started_at.isoformat() if self.started_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
        }
