from flask import Blueprint, request
from middleware.auth import get_current_user, role_required
from models.appointment import Appointment
from models.clinical import LabTest, MedicalRecord
from services.clinical_service import create_medical_record, request_lab_test, update_lab_test_result
from utils.response import error_response, success_response

records_bp = Blueprint("records", __name__, url_prefix="/api")


@records_bp.get("/medical-records")
@role_required("patient", "doctor", "admin")
def list_medical_records():
    user = get_current_user()
    query = MedicalRecord.query
    patient_id = request.args.get("patient_id", type=int)

    if user.role == "patient":
        if not user.patient_profile:
            return error_response("Patient profile not found.", 404)
        query = query.filter_by(patient_id=user.patient_profile.id)
    elif user.role == "doctor":
        if not user.doctor_profile:
            return error_response("Doctor profile not found.", 404)
        assigned_patient_ids = [
            r[0]
            for r in Appointment.query.filter_by(doctor_id=user.doctor_profile.id)
            .with_entities(Appointment.patient_id)
            .distinct()
            .all()
        ]
        if patient_id:
            if patient_id not in assigned_patient_ids:
                return error_response("You can only view medical records of patients assigned to you.", 403)
            query = query.filter_by(patient_id=patient_id)
        else:
            query = query.filter(MedicalRecord.patient_id.in_(assigned_patient_ids)) if assigned_patient_ids else query.filter(False)
    else:
        if patient_id:
            query = query.filter_by(patient_id=patient_id)

    items = query.order_by(MedicalRecord.recorded_at.desc()).all()
    return success_response([r.to_dict() for r in items])


@records_bp.post("/medical-records")
@role_required("doctor", "admin")
def add_medical_record():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    rec, err, code = create_medical_record(data, user)
    if err:
        return error_response(err, code)
    return success_response(rec, "Medical record added", code)


@records_bp.get("/lab-tests")
@role_required("patient", "doctor", "admin")
def list_lab_tests():
    user = get_current_user()
    query = LabTest.query
    patient_id = request.args.get("patient_id", type=int)

    if user.role == "patient":
        if not user.patient_profile:
            return error_response("Patient profile not found.", 404)
        query = query.filter_by(patient_id=user.patient_profile.id)
    elif user.role == "doctor":
        if not user.doctor_profile:
            return error_response("Doctor profile not found.", 404)
        query = query.filter_by(doctor_id=user.doctor_profile.id)
        if patient_id:
            query = query.filter_by(patient_id=patient_id)
    else:
        if patient_id:
            query = query.filter_by(patient_id=patient_id)

    items = query.order_by(LabTest.requested_at.desc()).all()
    return success_response([lt.to_dict() for lt in items])


@records_bp.post("/lab-tests")
@role_required("doctor", "admin")
def create_lab_test():
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    lab, err, code = request_lab_test(data, user)
    if err:
        return error_response(err, code)
    return success_response(lab, "Lab test requested", code)


@records_bp.patch("/lab-tests/<int:test_id>")
@role_required("doctor", "admin")
def patch_lab_test(test_id):
    user = get_current_user()
    data = request.get_json(silent=True) or {}
    lab, err, code = update_lab_test_result(test_id, data, user)
    if err:
        return error_response(err, code)
    return success_response(lab, "Lab test updated", code)
