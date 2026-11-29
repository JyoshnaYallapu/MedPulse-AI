from extensions import db
from models.notification import Notification


def create_notification(
    user_id: int,
    title: str,
    message: str,
    notif_type: str = "system",
    related_entity_type: str = None,
    related_entity_id: int = None,
):
    notif = Notification(
        user_id=user_id,
        title=title,
        message=message,
        type=notif_type,
        related_entity_type=related_entity_type,
        related_entity_id=related_entity_id,
    )
    db.session.add(notif)
    return notif
