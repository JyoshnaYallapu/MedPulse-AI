from routes.auth import auth_bp
from routes.departments import departments_bp
from routes.doctors import doctors_bp
from routes.patients import patients_bp
from routes.appointments import appointments_bp
from routes.queue import queue_bp
from routes.prescriptions import prescriptions_bp
from routes.medical_records import records_bp
from routes.notifications import notifications_bp
from routes.admin import admin_bp
from routes.ai import ai_bp

ALL_BLUEPRINTS = [
    auth_bp,
    departments_bp,
    doctors_bp,
    patients_bp,
    appointments_bp,
    queue_bp,
    prescriptions_bp,
    records_bp,
    notifications_bp,
    admin_bp,
    ai_bp,
]
