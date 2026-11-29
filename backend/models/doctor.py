from datetime import datetime, timezone
from extensions import db


class Doctor(db.Model):
    __tablename__ = "doctors"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False)
    department_id = db.Column(db.Integer, db.ForeignKey("departments.id", ondelete="RESTRICT"), nullable=False, index=True)
    specialization = db.Column(db.String(120), nullable=False, index=True)
    qualification = db.Column(db.String(200), nullable=True)
    license_number = db.Column(db.String(80), unique=True, nullable=False)
    experience_years = db.Column(db.Integer, nullable=False, default=1)
    consultation_fee = db.Column(db.Float, nullable=False, default=500.0)
    room_number = db.Column(db.String(30), nullable=True)
    bio = db.Column(db.Text, nullable=True)
    avg_consultation_minutes = db.Column(db.Integer, nullable=False, default=15)
    is_available_today = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    user = db.relationship("User", back_populates="doctor_profile")
    department = db.relationship("Department", back_populates="doctors")
    availabilities = db.relationship("DoctorAvailability", back_populates="doctor", cascade="all, delete-orphan")
    appointments = db.relationship("Appointment", back_populates="doctor")

    def to_dict(self, include_availabilities=False):
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "full_name": self.user.full_name if self.user else None,
            "email": self.user.email if self.user else None,
            "phone": self.user.phone if self.user else None,
            "is_active": self.user.is_active if self.user else False,
            "department_id": self.department_id,
            "department_name": self.department.name if self.department else None,
            "department_code": self.department.code if self.department else None,
            "specialization": self.specialization,
            "qualification": self.qualification,
            "license_number": self.license_number,
            "experience_years": self.experience_years,
            "consultation_fee": self.consultation_fee,
            "room_number": self.room_number,
            "bio": self.bio,
            "avg_consultation_minutes": self.avg_consultation_minutes,
            "is_available_today": self.is_available_today,
        }
        if include_availabilities:
            data["availabilities"] = [a.to_dict() for a in sorted(self.availabilities, key=lambda x: (x.day_of_week, x.start_time))]
        return data
