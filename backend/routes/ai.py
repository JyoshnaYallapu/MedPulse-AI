from flask import Blueprint, request
from flask_jwt_extended import verify_jwt_in_request
from middleware.auth import get_current_user
from services.ai_service import ask_hospital_assistant
from utils.response import error_response, success_response

ai_bp = Blueprint("ai", __name__, url_prefix="/api/ai")


@ai_bp.post("/chat")
def chat():
    user = None
    try:
        verify_jwt_in_request(optional=True)
        user = get_current_user()
    except Exception:
        user = None

    data = request.get_json(silent=True) or {}
    message = data.get("message") or ""
    if not message.strip():
        return error_response("Message is required.", 400)

    response = ask_hospital_assistant(message, user=user)
    return success_response(response)
