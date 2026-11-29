from datetime import date, timedelta
from sqlalchemy import func
from extensions import db
from models.appointment import Appointment
from models.department import Department
from models.doctor import Doctor
from models.patient import Patient
from models.queue import QueueEntry
from models.user import User


def get_admin_analytics():
    today = date.today()

    total_patients = Patient.query.count()
    total_doctors = Doctor.query.count()
    active_doctors = Doctor.query.join(User).filter(User.is_active.is_(True)).count()
    total_departments = Department.query.count()
    total_appointments = Appointment.query.count()
    todays_appointments = Appointment.query.filter(Appointment.appointment_date == today).count()
    completed_appointments = Appointment.query.filter(Appointment.status == "Completed").count()
    cancelled_appointments = Appointment.query.filter(Appointment.status == "Cancelled").count()
    pending_appointments = Appointment.query.filter(
        Appointment.status.in_(["Pending", "Confirmed", "Checked-In", "In Consultation"])
    ).count()

    avg_wait_val = (
        db.session.query(func.avg(QueueEntry.estimated_wait_minutes))
        .filter(QueueEntry.queue_date == today, QueueEntry.status.in_(["Waiting", "Called"]))
        .scalar()
    )
    avg_waiting_time = round(float(avg_wait_val or 0), 1)

    # Appointment trends over the last 7 days + next 6 days
    start_range = today - timedelta(days=6)
    end_range = today + timedelta(days=6)
    trend_rows = (
        db.session.query(
            Appointment.appointment_date,
            Appointment.status,
            func.count(Appointment.id),
        )
        .filter(Appointment.appointment_date >= start_range, Appointment.appointment_date <= end_range)
        .group_by(Appointment.appointment_date, Appointment.status)
        .all()
    )

    trend_map = {}
    cur = start_range
    while cur <= end_range:
        iso = cur.isoformat()
        trend_map[iso] = {
            "date": iso,
            "label": cur.strftime("%b %d"),
            "total": 0,
            "completed": 0,
            "cancelled": 0,
            "upcoming": 0,
        }
        cur += timedelta(days=1)

    for appt_date, status, cnt in trend_rows:
        iso = appt_date.isoformat()
        if iso in trend_map:
            trend_map[iso]["total"] += cnt
            if status == "Completed":
                trend_map[iso]["completed"] += cnt
            elif status == "Cancelled":
                trend_map[iso]["cancelled"] += cnt
            else:
                trend_map[iso]["upcoming"] += cnt

    # Department-wise distribution
    dept_rows = (
        db.session.query(
            Department.name,
            func.count(Appointment.id),
        )
        .outerjoin(Appointment, Department.id == Appointment.department_id)
        .group_by(Department.id, Department.name)
        .order_by(func.count(Appointment.id).desc())
        .all()
    )
    department_distribution = [{"department": name, "appointments": count} for name, count in dept_rows]

    # Status breakdown
    status_rows = (
        db.session.query(Appointment.status, func.count(Appointment.id))
        .group_by(Appointment.status)
        .all()
    )
    status_distribution = [{"status": st, "count": cnt} for st, cnt in status_rows]

    return {
        "summary": {
            "total_patients": total_patients,
            "total_doctors": total_doctors,
            "active_doctors": active_doctors,
            "total_departments": total_departments,
            "total_appointments": total_appointments,
            "todays_appointments": todays_appointments,
            "completed_appointments": completed_appointments,
            "cancelled_appointments": cancelled_appointments,
            "pending_appointments": pending_appointments,
            "avg_waiting_time": avg_waiting_time,
        },
        "appointment_trends": list(trend_map.values()),
        "department_distribution": department_distribution,
        "status_distribution": status_distribution,
    }
