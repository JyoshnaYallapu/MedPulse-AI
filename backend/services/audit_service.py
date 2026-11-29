from flask import request
from extensions import db
from models.audit_log import AuditLog


def log_audit(actor_user, action: str, entity_type: str, entity_id=None, details: str = None):
    ip_addr = None
    try:
        ip_addr = request.headers.get("X-Forwarded-For", request.remote_addr)
    except RuntimeError:
        ip_addr = None

    entry = AuditLog(
        actor_user_id=actor_user.id if actor_user else None,
        actor_email=actor_user.email if actor_user else "system",
        actor_role=actor_user.role if actor_user else "system",
        action=action,
        entity_type=entity_type,
        entity_id=str(entity_id) if entity_id is not None else None,
        details=details,
        ip_address=ip_addr,
    )
    db.session.add(entry)
    return entry
