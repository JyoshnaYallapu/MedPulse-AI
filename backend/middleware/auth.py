from functools import wraps
from flask_jwt_extended import verify_jwt_in_request, get_jwt_identity
from extensions import db
from models.user import User
from utils.response import error_response


def get_current_user():
    identity = get_jwt_identity()
    if not identity:
        return None
    try:
        user_id = int(identity)
    except (TypeError, ValueError):
        return None
    return db.session.get(User, user_id)


def role_required(*allowed_roles):
    def decorator(fn):
        @wraps(fn)
        def wrapper(*args, **kwargs):
            verify_jwt_in_request()
            user = get_current_user()
            if not user:
                return error_response("Authentication required", 401)
            if not user.is_active:
                return error_response("Account is deactivated. Please contact administration.", 403)
            if allowed_roles and user.role not in allowed_roles:
                return error_response("You do not have permission to access this resource.", 403)
            return fn(*args, **kwargs)

        return wrapper

    return decorator
