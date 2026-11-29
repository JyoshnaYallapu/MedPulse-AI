from flask import Blueprint, request
from extensions import db
from middleware.auth import get_current_user, role_required
from models.clinical import Prescription
from services.clinical_service import create_prescription
from utils.response import error_response, success_response

prescriptions_bp = Blueprint("prescriptions", __name__, url_prefix="/api/prescriptions")


@prescriptions_bp.get("")
@role_required("patient", "doctor", "admin")
def list_prescriptions():
    user = get_current_user()
    query = Prescription.query
    if user.role == "patient":
        if not user.patient_profile:
            return error_response("Patient profile not found.", 404)
        query = query.filter_by(patient_id=user.patient_profile.id)
    elif user.role == "doctor":
        if not user.doctor_profile:
            return error_response("Doctor profile not found.", 404)
        query = query.filter_by(doctor_id=user.doctor_profile.id)

    patient_id = request.args.get("patient_id", type=int)
    if patient_id and user.role in ("admin", "doctor"):
        query = query.filter_by(patient_id=patient_id)

    items = query.order_by(Prescription.created_at.desc()).all()
    return success_response([p.to_dict() for p in items])


@prescriptions_bp.post("")
@role_required("doctor")
def create_rx():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    rx, err, code = create_prescription(data, user)
    if err:
        return error_response(err, code)
    return success_response(rx, "Prescription saved", code)


@prescriptions_bp.get("/<int:rx_id>")
@role_required("patient", "doctor", "admin")
def get_rx(rx_id):
    user = get_current_user()
    rx = db.session.get(Prescription, rx_id)
    if not rx:
        return error_response("Prescription not found.", 404)
    if user.role == "patient" and (not user.patient_profile or rx.patient_id != user.patient_profile.id):
        return error_response("Unauthorized.", 403)
    if user.role == "doctor" and (not user.doctor_profile or rx.doctor_id != user.doctor_profile.id):
        return error_response("Unauthorized.", 403)
    return success_response(rx.to_dict())
