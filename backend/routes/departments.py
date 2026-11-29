from flask import Blueprint, request
from extensions import db
from middleware.auth import get_current_user, role_required
from models.department import Department
from services.audit_service import log_audit
from utils.response import error_response, success_response

departments_bp = Blueprint("departments", __name__, url_prefix="/api/departments")


@departments_bp.get("")
def list_departments():
    include_inactive = request.args.get("include_inactive") == "true"
    include_stats = request.args.get("include_stats", "true") == "true"
    query = Department.query
    if not include_inactive:
        query = query.filter_by(is_active=True)
    depts = query.order_by(Department.name.asc()).all()
    return success_response([d.to_dict(include_stats=include_stats) for d in depts])


@departments_bp.post("")
@role_required("admin")
def create_department():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    code = (data.get("code") or "").strip().upper()
    if not name or not code:
        return error_response("Department name and code are required.", 400)
    if Department.query.filter((Department.name == name) | (Department.code == code)).first():
        return error_response("Department name or code already exists.", 409)

    dept = Department(
        name=name,
        code=code,
        description=(data.get("description") or "").strip() or None,
        floor=(data.get("floor") or "").strip() or None,
        phone_extension=(data.get("phone_extension") or "").strip() or None,
        is_active=bool(data.get("is_active", True)),
    )
    db.session.add(dept)
    db.session.flush()
    log_audit(user, "DEPARTMENT_CREATED", "department", dept.id, f"Created department {dept.name} ({dept.code})")
    db.session.commit()
    return success_response(dept.to_dict(include_stats=True), "Department created", 201)


@departments_bp.put("/<int:dept_id>")
@role_required("admin")
def update_department(dept_id):
    user = get_current_user()
    dept = db.session.get(Department, dept_id)
    if not dept:
        return error_response("Department not found.", 404)

    data = request.get_json(silent=True) or {}
    if "name" in data and data["name"]:
        dept.name = data["name"].strip()
    if "code" in data and data["code"]:
        dept.code = data["code"].strip().upper()
    if "description" in data:
        dept.description = (data["description"] or "").strip() or None
    if "floor" in data:
        dept.floor = (data["floor"] or "").strip() or None
    if "phone_extension" in data:
        dept.phone_extension = (data["phone_extension"] or "").strip() or None
    if "is_active" in data:
        dept.is_active = bool(data["is_active"])

    log_audit(user, "DEPARTMENT_UPDATED", "department", dept.id, f"Updated department {dept.name}")
    db.session.commit()
    return success_response(dept.to_dict(include_stats=True), "Department updated")
