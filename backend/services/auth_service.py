from datetime import datetime, timezone
from flask_jwt_extended import create_access_token
from extensions import db
from models.user import User
from models.patient import Patient
from services.audit_service import log_audit
from services.notification_service import create_notification
from utils.id_generator import generate_code
from utils.validators import is_valid_email, is_valid_phone, parse_date


def register_patient_user(data: dict):
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    phone = (data.get("phone") or "").strip()

    if len(full_name) < 2:
        return None, "Full name must be at least 2 characters."
    if not is_valid_email(email):
        return None, "Please enter a valid email address."
    if len(password) < 6:
        return None, "Password must be at least 6 characters long."
    if phone and not is_valid_phone(phone):
        return None, "Please enter a valid phone number."

    if User.query.filter_by(email=email).first():
        return None, "An account with this email already exists."

    user = User(
        email=email,
        full_name=full_name,
        phone=phone or None,
        role="patient",
        is_active=True,
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()

    dob = parse_date(data.get("date_of_birth")) if data.get("date_of_birth") else None
    patient = Patient(
        user_id=user.id,
        patient_code=generate_code("PAT"),
        date_of_birth=dob,
        gender=(data.get("gender") or "").strip() or None,
        blood_group=(data.get("blood_group") or "").strip() or None,
        address=(data.get("address") or "").strip() or None,
        emergency_contact_name=(data.get("emergency_contact_name") or "").strip() or None,
        emergency_contact_phone=(data.get("emergency_contact_phone") or "").strip() or None,
    )
    db.session.add(patient)
    db.session.flush()

    create_notification(
        user_id=user.id,
        title="Welcome to MediCare Smart Hospital",
        message="Your patient portal account is active. You can now book appointments and track your live queue position.",
        notif_type="system",
    )
    log_audit(user, "PATIENT_REGISTERED", "user", user.id, f"Patient registered: {email}")
    db.session.commit()

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "email": user.email},
    )
    return {
        "access_token": token,
        "user": _serialize_authenticated_user(user),
    }, None


def authenticate_user(email: str, password: str, expected_role: str = None):
    email_clean = (email or "").strip().lower()
    if not email_clean or not password:
        return None, "Email and password are required."

    user = User.query.filter_by(email=email_clean).first()
    if not user or not user.check_password(password):
        return None, "Invalid email or password."

    if not user.is_active:
        return None, "Your account is currently deactivated. Please contact hospital administration."

    if expected_role and user.role != expected_role:
        return None, f"This account does not have {expected_role} access."

    user.last_login_at = datetime.now(timezone.utc)
    log_audit(user, "USER_LOGIN", "user", user.id, f"Successful login as {user.role}")
    db.session.commit()

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "email": user.email},
    )
    return {
        "access_token": token,
        "user": _serialize_authenticated_user(user),
    }, None


def _serialize_authenticated_user(user: User) -> dict:
    payload = user.to_dict()
    if user.role == "patient" and user.patient_profile:
        payload["patient"] = user.patient_profile.to_dict()
    elif user.role == "doctor" and user.doctor_profile:
        payload["doctor"] = user.doctor_profile.to_dict()
    return payload
