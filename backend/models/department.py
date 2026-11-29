from datetime import datetime, timezone
from extensions import db


class Department(db.Model):
    __tablename__ = "departments"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), unique=True, nullable=False, index=True)
    code = db.Column(db.String(20), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=True)
    floor = db.Column(db.String(50), nullable=True)
    phone_extension = db.Column(db.String(30), nullable=True)
    is_active = db.Column(db.Boolean, nullable=False, default=True)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    doctors = db.relationship("Doctor", back_populates="department")
    appointments = db.relationship("Appointment", back_populates="department")

    def to_dict(self, include_stats=False):
        data = {
            "id": self.id,
            "name": self.name,
            "code": self.code,
            "description": self.description,
            "floor": self.floor,
            "phone_extension": self.phone_extension,
            "is_active": self.is_active,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_stats:
            data["doctor_count"] = len([d for d in self.doctors if d.user and d.user.is_active])
            data["appointment_count"] = len(self.appointments)
        return data
