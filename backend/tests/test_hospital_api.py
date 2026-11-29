import os
import sys
from datetime import date, timedelta

import pytest

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from app import create_app
from config import Config
from extensions import db
from seed import seed_database


class TestConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    JWT_SECRET_KEY = "test-jwt-secret-key-for-pytest-only"
    SECRET_KEY = "test-secret-key-for-pytest-only"


@pytest.fixture()
def client():
    app = create_app(TestConfig, auto_seed=True)
    with app.test_client() as test_client:
        yield test_client


def _auth_headers(client, email, password):
    resp = client.post("/api/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200
    token = resp.get_json()["data"]["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_demo_logins(client):
    health = client.get("/api/health")
    assert health.status_code == 200

    for email, pw, expected_role in [
        ("patient@medicare.com", "Demo@123", "patient"),
        ("arjun@hospital.com", "Doctor@123", "doctor"),
        ("admin@medicare.com", "Admin@123", "admin"),
    ]:
        r = client.post("/api/auth/login", json={"email": email, "password": pw})
        assert r.status_code == 200
        data = r.get_json()["data"]
        assert data["user"]["role"] == expected_role
        assert "access_token" in data

    bad = client.post("/api/auth/login", json={"email": "patient@medicare.com", "password": "wrong"})
    assert bad.status_code == 401


def test_patient_registration_and_rbac(client):
    reg = client.post(
        "/api/auth/register",
        json={
            "full_name": "Test Patient",
            "email": "newpatient@example.com",
            "password": "Password123",
            "phone": "9876543210",
        },
    )
    assert reg.status_code == 201

    patient_headers = _auth_headers(client, "patient@medicare.com", "Demo@123")
    doctor_headers = _auth_headers(client, "arjun@hospital.com", "Doctor@123")
    admin_headers = _auth_headers(client, "admin@medicare.com", "Admin@123")

    # Patient cannot access doctor or admin routes
    assert client.get("/api/doctors/me/dashboard", headers=patient_headers).status_code == 403
    assert client.get("/api/admin/analytics", headers=patient_headers).status_code == 403

    # Doctor cannot access admin routes
    assert client.get("/api/admin/analytics", headers=doctor_headers).status_code == 403

    # Admin can access analytics
    analytics = client.get("/api/admin/analytics", headers=admin_headers)
    assert analytics.status_code == 200
    assert analytics.get_json()["data"]["summary"]["total_doctors"] >= 10


def test_booking_double_booking_and_cancellation(client):
    patient_headers = _auth_headers(client, "patient@medicare.com", "Demo@123")
    future_date = (date.today() + timedelta(days=5)).isoformat()

    # Past date rejected
    past_date = (date.today() - timedelta(days=2)).isoformat()
    past_resp = client.post(
        "/api/appointments",
        headers=patient_headers,
        json={
            "department_id": 1,
            "doctor_id": 1,
            "appointment_date": past_date,
            "time_slot": "09:00 AM - 09:30 AM",
            "symptoms": "Checkup",
        },
    )
    assert past_resp.status_code == 400

    # Ensure we pick a weekday (Mon-Fri) where doctor 1 is scheduled
    test_dt = date.today() + timedelta(days=1)
    while test_dt.weekday() > 4:
        test_dt += timedelta(days=1)
    target_date = test_dt.isoformat()

    slots_resp = client.get(f"/api/doctors/1/slots?date={target_date}")
    assert slots_resp.status_code == 200
    available_slots = [s for s in slots_resp.get_json()["data"]["slots"] if s["is_available"]]
    assert len(available_slots) > 0
    chosen_slot = available_slots[0]["time_slot"]

    # Book first time
    book1 = client.post(
        "/api/appointments",
        headers=patient_headers,
        json={
            "department_id": 1,
            "doctor_id": 1,
            "appointment_date": target_date,
            "time_slot": chosen_slot,
            "symptoms": "Routine cardiology follow-up",
        },
    )
    assert book1.status_code == 201
    appt_id = book1.get_json()["data"]["id"]

    # Second booking for same doctor/date/slot must fail (409 Conflict)
    book2 = client.post(
        "/api/appointments",
        headers=patient_headers,
        json={
            "department_id": 1,
            "doctor_id": 1,
            "appointment_date": target_date,
            "time_slot": chosen_slot,
            "symptoms": "Duplicate attempt",
        },
    )
    assert book2.status_code == 409

    # Cancel booking -> slot becomes available again
    cancel_resp = client.post(
        f"/api/appointments/{appt_id}/cancel",
        headers=patient_headers,
        json={"reason": "Testing cancellation"},
    )
    assert cancel_resp.status_code == 200
    assert cancel_resp.get_json()["data"]["status"] == "Cancelled"


def test_queue_and_clinical_workflow(client):
    doctor_headers = _auth_headers(client, "arjun@hospital.com", "Doctor@123")
    today_iso = date.today().isoformat()

    # Doctor checks queue
    q_resp = client.get(f"/api/queue?date={today_iso}", headers=doctor_headers)
    assert q_resp.status_code == 200
    entries = q_resp.get_json()["data"]
    assert len(entries) >= 1

    # Complete existing in-consultation entry first if present
    for e in entries:
        if e["status"] == "In consultation":
            done_resp = client.patch(
                f"/api/queue/{e['id']}/status",
                headers=doctor_headers,
                json={"status": "Completed"},
            )
            assert done_resp.status_code == 200

    # Call next patient
    call_resp = client.post(
        "/api/queue/call-next",
        headers=doctor_headers,
        json={"doctor_id": 1, "date": today_iso},
    )
    assert call_resp.status_code == 200
    called_entry = call_resp.get_json()["data"]
    assert called_entry["status"] == "Called"

    # Doctor writes prescription & requests lab test
    rx_resp = client.post(
        "/api/prescriptions",
        headers=doctor_headers,
        json={
            "appointment_id": called_entry["appointment_id"],
            "diagnosis": "Mild Hypertension",
            "items": [
                {
                    "medication_name": "Amlodipine",
                    "dosage": "5 mg",
                    "frequency": "Once daily",
                    "duration": "30 days",
                }
            ],
        },
    )
    assert rx_resp.status_code == 201

    lab_resp = client.post(
        "/api/lab-tests",
        headers=doctor_headers,
        json={
            "appointment_id": called_entry["appointment_id"],
            "test_name": "ECG 12-Lead",
            "category": "Cardiology",
            "priority": "Routine",
        },
    )
    assert lab_resp.status_code == 201


def test_ai_assistant_safety_and_guidance(client):
    guidance = client.post("/api/ai/chat", json={"message": "How do I book an appointment?"})
    assert guidance.status_code == 200
    assert "Book Appointment" in guidance.get_json()["data"]["reply"]

    guard = client.post("/api/ai/chat", json={"message": "Diagnose me and prescribe a pill for chest pain"})
    assert guard.status_code == 200
    assert "cannot diagnose" in guard.get_json()["data"]["reply"].lower()
