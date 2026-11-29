from flask import Blueprint, request
from flask_jwt_extended import jwt_required
from extensions import db
from middleware.auth import get_current_user
from services.audit_service import log_audit
from services.auth_service import authenticate_user, register_patient_user, _serialize_authenticated_user
from utils.response import error_response, success_response

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json(silent=True) or {}
    result, err = register_patient_user(data)
    if err:
        return error_response(err, 400)
    return success_response(result, "Patient registered successfully", 201)


@auth_bp.post("/login")
def login():
    data = request.get_json(silent=True) or {}
    email = data.get("email")
    password = data.get("password")
    expected_role = data.get("role")
    result, err = authenticate_user(email, password, expected_role=expected_role)
    if err:
        return error_response(err, 401)
    return success_response(result, "Login successful", 200)


@auth_bp.get("/me")
@jwt_required()
def me():
    user = get_current_user()
    if not user or not user.is_active:
        return error_response("Account unavailable or inactive", 401)
    return success_response(_serialize_authenticated_user(user), "User profile loaded")


@auth_bp.post("/logout")
@jwt_required()
def logout():
    user = get_current_user()
    if user:
        log_audit(user, "USER_LOGOUT", "user", user.id, "User signed out")
        db.session.commit()
    return success_response(None, "Logged out successfully")


@auth_bp.post("/change-password")
@jwt_required()
def change_password():
    user = get_current_user()
    if not user:
        return error_response("Unauthorized", 401)
    data = request.get_json(silent=True) or {}
    current_pw = data.get("current_password") or ""
    new_pw = data.get("new_password") or ""
    if not user.check_password(current_pw):
        return error_response("Current password is incorrect.", 400)
    if len(new_pw) < 6:
        return error_response("New password must be at least 6 characters.", 400)
    user.set_password(new_pw)
    log_audit(user, "PASSWORD_CHANGED", "user", user.id, "User changed password")
    db.session.commit()
    return success_response(None, "Password updated successfully")
