# MedPulse AI — Smart Hospital Appointment & Queue Management System

A full-stack, role-based Healthcare platform built with **React**, **TypeScript**, **Tailwind CSS**, **Recharts**, **Flask**, **SQLAlchemy**, **Flask-Migrate**, **JWT**, and **Bcrypt**.

## Key Features

### 1. Authentication & Role-Based Access Control (RBAC)
- JWT authentication (`Flask-JWT-Extended`) and password hashing (`Flask-Bcrypt`).
- Three isolated portals: **Patient**, **Doctor**, and **Administrator**.
- Protected React routes and backend `@role_required(...)` guards.
- Session expiration handling and one-click demo login support.

### 2. Patient Portal
- **Dashboard:** Upcoming appointment card, live queue token & position, estimated wait time, total appointments, recent activity, and in-app notifications.
- **Appointment Booking:** 4-step workflow (Department → Doctor → Date → Real-time available slots) with backend validation, double-booking prevention, past-date rejection, and downloadable appointment confirmation receipts.
- **Appointments & Queue:** Same-day check-in, appointment cancellation, and status tracking.
- **Medical Records:** View digital prescriptions, clinical visit summaries/vitals, and lab reports.
- **Doctors Directory & Profile:** Search specialists by name/department and manage personal, medical, and insurance details.

### 3. Doctor Clinical Console
- **Dashboard:** Today's appointments, completed/pending counts, and average patient wait time.
- **Consultation Workspace:** Start consultation, complete visit, record clinical diagnosis & notes, issue multi-item prescriptions, and request lab tests.
- **Live Queue Console:** Call next patient, start consultation, skip, re-queue, and mark completed.
- **Availability Manager:** Configure weekly working days, consultation hours, slot durations, and daily availability toggle.
- **Assigned Patients:** Access clinical profiles only for patients assigned to the doctor.

### 4. Administrator Command Center
- **Analytics Dashboard:** Real database-backed KPIs + Recharts trend and department distribution charts.
- **Management Modules:** Patients, Doctors (schedules & department assignments), Departments, Appointments (search, filter, reschedule, cancel), Live Queue Monitor, User/Role accounts, and Audit Logs.

### 5. Notifications & AI Hospital Assistant
- Automatic in-app notifications on booking, cancellation, rescheduling, queue token call, consultation completion, prescriptions, and lab reports.
- **AI Hospital Assistant:** Configurable LLM integration via `LLM_API_KEY` with an automatic rule-based fallback engine and strict non-diagnosis safety guardrails.

---

## Demo Credentials

| Role | Email | Password | Notes |
| :--- | :--- | :--- | :--- |
| **Patient** | `patient@medicare.com` | `Demo@123` | Alex Morgan (`PAT-2026-0001`) |
| **Doctor** | `arjun@hospital.com` | `Doctor@123` | Dr. Arjun Sharma (Cardiology) |
| **Administrator** | `admin@medicare.com` | `Admin@123` | Dr. Elena Vance (Hospital Admin) |

Additional seeded doctor accounts (`priya@hospital.com`, `rajesh@hospital.com`, `sunita@hospital.com`, `vikram@hospital.com`, etc.) also use password `Doctor@123`.

---

## Project Structure

```text
MedPulse-AI/
├── backend/
│   ├── app.py                 # Flask application factory & CLI seed command
│   ├── config.py              # Environment-driven configuration (SQLite / PostgreSQL)
│   ├── extensions.py          # SQLAlchemy, Migrate, JWT, Bcrypt, CORS
│   ├── seed.py                # Idempotent demo dataset (6 depts, 12 docs, 22 patients)
│   ├── models/                # 13 normalized SQLAlchemy models
│   ├── routes/                # Modular REST API blueprints (/api/*)
│   ├── services/              # Business logic separated from route handlers
│   ├── middleware/            # JWT & RBAC authorization decorators
│   ├── utils/                 # Uniform JSON response, pagination, validators, ID generator
│   ├── migrations/            # Alembic / Flask-Migrate database migrations
│   ├── tests/                 # Pytest API integration test suite
│   ├── .env.example
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/        # Reusable UI components (DataTable, Modal, Sidebar, etc.)
│   │   ├── contexts/          # AuthContext, ThemeContext, ToastContext
│   │   ├── layouts/           # DashboardLayout
│   │   ├── pages/             # Patient, Doctor, Admin & Auth pages
│   │   ├── services/          # Axios client + typed service layer
│   │   ├── types/             # TypeScript interfaces
│   │   └── utils/
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Local Setup & Running

### 1. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
```

Create `.env` from `.env.example` (set strong random values for `SECRET_KEY` and `JWT_SECRET_KEY`):
```bash
cp .env.example .env
```

Run database migrations and start the Flask server (automatically seeds demo data if the database is empty):
```bash
flask --app app db upgrade
python app.py
```
The backend runs on `http://127.0.0.1:5000`.

### 2. Frontend Setup
In a separate terminal:
```bash
cd frontend
npm install
npm run dev
```
The frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://127.0.0.1:5000`.

---

## API Overview

All API endpoints return a consistent JSON envelope:
```json
{
  "success": true,
  "message": "...",
  "data": { },
  "meta": { "page": 1, "per_page": 20, "total": 42, "pages": 3 }
}
```

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/change-password`
- **Departments & Doctors:** `GET /api/departments`, `GET /api/doctors`, `GET /api/doctors/<id>/slots`, `GET / PUT /api/doctors/<id>/availability`, `GET /api/doctors/me/dashboard`, `GET /api/doctors/me/patients`
- **Patients & Appointments:** `GET / POST /api/patients`, `GET /api/patients/me/dashboard`, `GET / POST /api/appointments`, `POST /api/appointments/<id>/cancel`, `POST /api/appointments/<id>/reschedule`, `POST /api/appointments/<id>/workflow`
- **Queue, Clinical, Notifications, Admin & AI:** `GET /api/queue`, `POST /api/queue/check-in/<appointment_id>`, `POST /api/queue/call-next`, `GET / POST /api/prescriptions`, `GET / POST /api/medical-records`, `GET / POST /api/lab-tests`, `GET /api/notifications`, `GET /api/admin/analytics`, `POST /api/ai/chat`

---

## Testing

### Backend Integration Tests
```bash
cd backend
pytest -v tests/test_hospital_api.py
```

### Frontend Typecheck & Production Build
```bash
cd frontend
npm run build
```

---

## Author
**Jyoshna Yallapu** — [GitHub](https://github.com/JyoshnaYallapu)   