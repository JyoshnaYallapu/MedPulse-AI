import httpx
from flask import current_app
from models.department import Department
from models.doctor import Doctor
from models.user import User

DEPARTMENT_KEYWORDS = {
    "Cardiology": ["heart", "chest", "cardiac", "palpitation", "blood pressure", "bp", "ecg"],
    "Neurology": ["headache", "migraine", "brain", "nerve", "seizure", "dizziness", "numbness", "stroke"],
    "Orthopedics": ["bone", "fracture", "joint", "knee", "back pain", "spine", "shoulder", "sprain"],
    "Pediatrics": ["child", "baby", "infant", "kid", "pediatric", "vaccination", "toddler"],
    "Emergency Care": ["emergency", "urgent", "trauma", "accident", "bleeding", "severe", "24/7"],
    "Dermatology": ["skin", "rash", "acne", "allergy", "eczema", "itch"],
    "General Medicine": ["fever", "cold", "cough", "flu", "checkup", "fatigue", "general", "diabetes"],
}

STATUS_EXPLANATIONS = {
    "pending": "Your appointment request is recorded and awaiting confirmation.",
    "confirmed": "Your appointment slot is reserved. Please check in on the day of your visit.",
    "checked-in": "You are checked into the live hospital queue. Watch your queue number and estimated wait time.",
    "in consultation": "The doctor is currently seeing you.",
    "completed": "Your consultation is finished. Prescriptions, notes, and lab orders are available in Medical Records.",
    "cancelled": "This appointment was cancelled and the time slot has been released.",
    "waiting": "Queue status: You are waiting in line for your turn.",
    "called": "Queue status: The doctor is calling your token now! Please proceed to the consultation room.",
    "skipped": "Queue status: You were temporarily skipped. Contact the front desk or re-check-in if you have arrived.",
}

MEDICAL_DIAGNOSIS_TRIGGERS = [
    "diagnose me", "what disease do i have", "prescribe", "which medicine should i take",
    "dosage for", "what pill", "antibiotic should", "am i having a heart attack",
]

SAFETY_DISCLAIMER = (
    "Note: I am a hospital navigation assistant and cannot diagnose medical conditions or prescribe medications. "
    "For medical emergencies, please call 1800-MED-CARE or visit Emergency Care immediately."
)


def _get_hospital_context_summary():
    departments = Department.query.filter_by(is_active=True).all()
    doctors = Doctor.query.join(User).filter(User.is_active.is_(True)).all()
    dept_lines = [f"- {d.name} ({d.code}, {d.floor or 'Main Building'}): {d.description or ''}" for d in departments]
    doc_lines = [
        f"- {doc.user.full_name} ({doc.department.name if doc.department else doc.specialization}, Room {doc.room_number or 'OPD'})"
        for doc in doctors
    ]
    return "\n".join(dept_lines), "\n".join(doc_lines)


def _rule_based_reply(message: str, user=None) -> dict:
    q = (message or "").strip().lower()

    if any(trigger in q for trigger in MEDICAL_DIAGNOSIS_TRIGGERS):
        return {
            "reply": (
                "I cannot diagnose medical conditions, interpret symptoms medically, or prescribe medications. "
                "Please book a consultation with one of our licensed physicians through the **Book Appointment** page, "
                "or visit **Emergency Care** immediately if your symptoms are urgent.\n\n"
                + SAFETY_DISCLAIMER
            ),
            "mode": "rule-based",
            "suggested_actions": [
                {"label": "Book an Appointment", "path": "/patient/book"},
                {"label": "Browse Doctors", "path": "/patient/doctors"},
            ],
        }

    # Booking guidance
    if any(w in q for w in ["how to book", "how do i book", "how can i book", "book appointment", "book an appointment", "schedule", "booking steps", "slot"]) or ("book" in q and "appointment" in q):
        return {
            "reply": (
                "Here is how to book an appointment at MediCare Smart Hospital:\n"
                "1. Open **Book Appointment** from your Patient Portal sidebar.\n"
                "2. Select the **Department** you need.\n"
                "3. Choose an available **Doctor** in that department.\n"
                "4. Pick your preferred **Date** — the system automatically loads real-time available time slots.\n"
                "5. Select an open time slot, enter your reason for visit, and click **Confirm Booking**.\n"
                "6. You will receive an instant confirmation ID and, for same-day visits, an automatic queue token!"
            ),
            "mode": "rule-based",
            "suggested_actions": [{"label": "Go to Book Appointment", "path": "/patient/book"}],
        }

    # Status explanations
    if "status" in q or any(st in q for st in STATUS_EXPLANATIONS):
        matched = [f"**{k.title()}**: {v}" for k, v in STATUS_EXPLANATIONS.items() if k in q]
        if matched:
            reply = "Here is what that status means:\n\n" + "\n".join(matched)
        else:
            reply = (
                "Appointment & Queue Status Guide:\n"
                + "\n".join(f"- **{k.title()}**: {v}" for k, v in STATUS_EXPLANATIONS.items())
            )
        return {
            "reply": reply,
            "mode": "rule-based",
            "suggested_actions": [{"label": "View My Appointments", "path": "/patient/appointments"}],
        }

    # Queue / waiting time help
    if any(w in q for w in ["queue", "waiting", "wait time", "token", "check in", "check-in"]):
        return {
            "reply": (
                "Our Smart Queue system tracks your live token and estimated wait time based on the number of patients ahead of you "
                "and your doctor's average consultation duration.\n"
                "- On the day of your appointment, click **Check In** from your dashboard or appointments list.\n"
                "- You'll receive a department token (e.g., `CAR-001`) and live position updates.\n"
                "- You'll also get an in-app notification as soon as the doctor calls your token."
            ),
            "mode": "rule-based",
            "suggested_actions": [{"label": "View Dashboard", "path": "/patient"}],
        }

    # Department / doctor finder
    matched_dept_name = None
    for dept_name, keywords in DEPARTMENT_KEYWORDS.items():
        if dept_name.lower() in q or any(kw in q for kw in keywords):
            matched_dept_name = dept_name
            break

    if matched_dept_name:
        dept = Department.query.filter(Department.name.ilike(f"%{matched_dept_name}%")).first()
        if dept:
            docs = (
                Doctor.query.join(User)
                .filter(Doctor.department_id == dept.id, User.is_active.is_(True))
                .all()
            )
            doc_text = "\n".join(
                f"- **{d.user.full_name}** — {d.qualification or d.specialization} ({d.experience_years} yrs exp, Room {d.room_number or 'OPD'})"
                for d in docs
            )
            return {
                "reply": (
                    f"For care related to **{dept.name}** ({dept.floor or 'Main Building'}):\n"
                    f"{dept.description or ''}\n\n"
                    f"**Available Specialists:**\n{doc_text or 'Please check the Doctors Directory for live schedules.'}\n\n"
                    + SAFETY_DISCLAIMER
                ),
                "mode": "rule-based",
                "suggested_actions": [
                    {"label": f"Book in {dept.name}", "path": "/patient/book"},
                    {"label": "Find Doctors", "path": "/patient/doctors"},
                ],
            }

    # List departments
    if any(w in q for w in ["department", "specialty", "specialties", "doctor", "services", "hours", "timing"]):
        depts = Department.query.filter_by(is_active=True).all()
        dept_list = "\n".join(f"- **{d.name}** ({d.floor or 'Main Block'}): {d.description or ''}" for d in depts)
        return {
            "reply": (
                f"MediCare Smart Hospital offers **{len(depts)} active departments**:\n\n{dept_list}\n\n"
                "OPD hours are typically **Monday – Saturday, 8:00 AM – 6:00 PM**, with **Emergency Care open 24/7**."
            ),
            "mode": "rule-based",
            "suggested_actions": [{"label": "Browse Doctors", "path": "/patient/doctors"}],
        }

    # Navigation help
    return {
        "reply": (
            "Hello! I'm the **MediCare Hospital Assistant**. I can help you with:\n"
            "- **Finding departments & specialists** (e.g., Cardiology, Neurology, Pediatrics, Orthopedics)\n"
            "- **Appointment booking steps** and real-time slot selection\n"
            "- **Understanding appointment & queue statuses**\n"
            "- **Checking in & tracking queue wait times**\n\n"
            "How can I help you navigate the hospital portal today?\n\n"
            + SAFETY_DISCLAIMER
        ),
        "mode": "rule-based",
        "suggested_actions": [
            {"label": "Book Appointment", "path": "/patient/book"},
            {"label": "My Appointments", "path": "/patient/appointments"},
            {"label": "Doctors Directory", "path": "/patient/doctors"},
        ],
    }


def ask_hospital_assistant(message: str, user=None) -> dict:
    clean_msg = (message or "").strip()
    if not clean_msg:
        return {"reply": "Please type a question so I can assist you.", "mode": "rule-based", "suggested_actions": []}

    # Always enforce medical diagnosis/prescription safety guard first
    if any(trigger in clean_msg.lower() for trigger in MEDICAL_DIAGNOSIS_TRIGGERS):
        return _rule_based_reply(clean_msg, user=user)

    api_key = current_app.config.get("LLM_API_KEY", "")
    if not api_key:
        return _rule_based_reply(clean_msg, user=user)

    base_url = current_app.config.get("LLM_API_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = current_app.config.get("LLM_MODEL", "gpt-4o-mini")
    dept_ctx, doc_ctx = _get_hospital_context_summary()

    role_info = f"Authenticated role: {user.role} ({user.full_name})" if user else "Guest user"
    system_prompt = (
        "You are MediCare Smart Hospital's helpful portal assistant. "
        "You help users navigate the hospital system, explain appointment booking steps, answer general hospital service questions, "
        "help find departments and doctors, and explain appointment/queue statuses.\n"
        "STRICT RULES:\n"
        "1. NEVER diagnose medical conditions or prescribe medications.\n"
        "2. NEVER claim access to private medical records unless the user is viewing their own authenticated portal.\n"
        "3. Keep answers concise, warm, and accurate to the hospital directory below.\n\n"
        f"{role_info}\n\n"
        f"Hospital Departments:\n{dept_ctx}\n\n"
        f"Active Doctors:\n{doc_ctx}"
    )

    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                f"{base_url}/chat/completions",
                headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
                json={
                    "model": model,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": clean_msg},
                    ],
                    "temperature": 0.3,
                    "max_tokens": 450,
                },
            )
            resp.raise_for_status()
            payload = resp.json()
            text = payload["choices"][0]["message"]["content"].strip()
            return {"reply": text, "mode": "llm", "suggested_actions": []}
    except Exception:
        # Graceful fallback if external LLM call fails
        return _rule_based_reply(clean_msg, user=user)
