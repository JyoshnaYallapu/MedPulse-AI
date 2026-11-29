from flask import Blueprint
from flask_jwt_extended import jwt_required
from extensions import db
from middleware.auth import get_current_user
from models.notification import Notification
from utils.response import error_response, success_response

notifications_bp = Blueprint("notifications", __name__, url_prefix="/api/notifications")


@notifications_bp.get("")
@jwt_required()
def list_notifications():
    user = get_current_user()
    if not user:
        return error_response("Unauthorized", 401)
    items = (
        Notification.query.filter_by(user_id=user.id)
        .order_by(Notification.created_at.desc())
        .limit(40)
        .all()
    )
    unread_count = Notification.query.filter_by(user_id=user.id, is_read=False).count()
    return success_response(
        {
            "items": [n.to_dict() for n in items],
            "unread_count": unread_count,
        }
    )


@notifications_bp.patch("/<int:notif_id>/read")
@jwt_required()
def mark_read(notif_id):
    user = get_current_user()
    notif = db.session.get(Notification, notif_id)
    if not notif or notif.user_id != user.id:
        return error_response("Notification not found.", 404)
    notif.is_read = True
    db.session.commit()
    return success_response(notif.to_dict(), "Notification marked as read")


@notifications_bp.patch("/read-all")
@jwt_required()
def mark_all_read():
    user = get_current_user()
    Notification.query.filter_by(user_id=user.id, is_read=False).update({"is_read": True})
    db.session.commit()
    return success_response(None, "All notifications marked as read")
