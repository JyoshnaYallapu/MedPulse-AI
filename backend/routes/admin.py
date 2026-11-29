from flask import Blueprint, request
from extensions import db
from middleware.auth import get_current_user, role_required
from models.audit_log import AuditLog
from models.user import User
from services.admin_service import get_admin_analytics
from services.audit_service import log_audit
from utils.pagination import paginate_query
from utils.response import error_response, success_response
from utils.validators import is_valid_email

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/analytics")
@role_required("admin")
def analytics():
    return success_response(get_admin_analytics())


@admin_bp.get("/users")
@role_required("admin")
def list_users():
    role = (request.args.get("role") or "").strip()
    search = (request.args.get("search") or "").strip().lower()
    query = User.query
    if role:
        query = query.filter_by(role=role)
    if search:
        like_term = f"%{search}%"
        query = query.filter((User.full_name.ilike(like_term)) | (User.email.ilike(like_term)))
    query = query.order_by(User.created_at.desc())

    if request.args.get("paginate") == "true":
        items, meta = paginate_query(query)
        return success_response([u.to_dict() for u in items], meta=meta)
    return success_response([u.to_dict() for u in query.all()])


@admin_bp.post("/users")
@role_required("admin")
def create_admin_user():
    actor = get_current_user()
    data = request.get_json(silent=True) or {}
    full_name = (data.get("full_name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    role = (data.get("role") or "admin").strip()
    if role not in ("admin", "patient", "doctor"):
        return error_response("Invalid role.", 400)
    if not full_name or not is_valid_email(email) or len(password) < 6:
        return error_response("full_name, valid email, and password (min 6 chars) are required.", 400)
    if User.query.filter_by(email=email).first():
        return error_response("Email already exists.", 409)

    user = User(
        email=email,
        full_name=full_name,
        phone=(data.get("phone") or "").strip() or None,
        role=role,
        is_active=bool(data.get("is_active", True)),
    )
    user.set_password(password)
    db.session.add(user)
    db.session.flush()
    log_audit(actor, "USER_CREATED", "user", user.id, f"Created {role} account {email}")
    db.session.commit()
    return success_response(user.to_dict(), "User account created", 201)


@admin_bp.patch("/users/<int:user_id>")
@role_required("admin")
def update_user(user_id):
    actor = get_current_user()
    target = db.session.get(User, user_id)
    if not target:
        return error_response("User not found.", 404)

    data = request.get_json(silent=True) or {}
    if target.id == actor.id and data.get("is_active") is False:
        return error_response("You cannot deactivate your own admin account.", 400)

    if "full_name" in data and data["full_name"]:
        target.full_name = data["full_name"].strip()
    if "phone" in data:
        target.phone = (data["phone"] or "").strip() or None
    if "is_active" in data:
        target.is_active = bool(data["is_active"])
    if "role" in data and data["role"] in ("patient", "doctor", "admin"):
        if target.id == actor.id and data["role"] != "admin":
            return error_response("You cannot demote your own admin role.", 400)
        target.role = data["role"]

    log_audit(
        actor,
        "USER_UPDATED",
        "user",
        target.id,
        f"Updated user {target.email}: role={target.role}, active={target.is_active}",
    )
    db.session.commit()
    return success_response(target.to_dict(), "User account updated")


@admin_bp.get("/audit-logs")
@role_required("admin")
def list_audit_logs():
    action = (request.args.get("action") or "").strip()
    query = AuditLog.query
    if action:
        query = query.filter(AuditLog.action.ilike(f"%{action}%"))
    query = query.order_by(AuditLog.created_at.desc())
    items, meta = paginate_query(query, default_per_page=25)
    return success_response([a.to_dict() for a in items], meta=meta)
