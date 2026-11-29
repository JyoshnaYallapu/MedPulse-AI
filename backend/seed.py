from datetime import date, datetime, timedelta, timezone
import json
from extensions import db
from models import (
    Appointment,
    AuditLog,
    Department,
    Doctor,
    DoctorAvailability,
    LabTest,
    MedicalRecord,
    Notification,
    Patient,
    Prescription,
    PrescriptionItem,
    QueueEntry,
    User,
)


def seed_database():
    if User.query.first() is not None:
        return False

    today = date.today()

    # 1. Departments (6 departments)
    departments_data = [
        ("Cardiology", "CAR", "Comprehensive heart, vascular, and interventional cardiac care.", "Block A - Floor 2", "201"),
        ("Neurology", "NEU", "Brain, spinal cord, stroke, and peripheral nervous system care.", "Block B - Floor 3", "305"),
        ("Orthopedics", "ORT", "Bone, joint, sports injury, and reconstructive orthopedic care.", "Block C - Floor 1", "112"),
        ("Pediatrics", "PED", "Newborn, child, and adolescent preventive and acute care.", "Block A - Floor 1", "104"),
        ("General Medicine", "GEN", "Primary adult medicine, chronic disease management, and health checkups.", "Block A - Ground", "100"),
        ("Emergency Care", "EMG", "24/7 rapid-response trauma, critical care, and emergency triage.", "Emergency Wing", "911"),
    ]
    dept_map = {}
    for name, code, desc, floor, ext in departments_data:
        dept = Department(name=name, code=code, description=desc, floor=floor, phone_extension=ext, is_active=True)
        db.session.add(dept)
        db.session.flush()
        dept_map[name] = dept

    # 2. Admin User
    admin_user = User(
        email="admin@medicare.com",
        full_name="Dr. Elena Vance (Hospital Admin)",
        phone="+1-555-010-0001",
        role="admin",
        is_active=True,
    )
    admin_user.set_password("Admin@123")
    db.session.add(admin_user)

    # 3. Doctors (12 doctors, preserving the 8 original specialists + 4 additional)
    doctors_data = [
        ("Dr. Arjun Sharma", "arjun@hospital.com", "Cardiology", "Interventional Cardiology", "MBBS, MD, DM (Cardiology)", "LIC-CAR-1001", 18, 800, "A-201", 15),
        ("Dr. Priya Mehta", "priya@hospital.com", "Pediatrics", "Pediatric Care & Neonatology", "MBBS, DCH, MD (Pediatrics)", "LIC-PED-1002", 12, 600, "A-108", 15),
        ("Dr. Rajesh Kumar", "rajesh@hospital.com", "Neurology", "Clinical Neurology & Stroke", "MBBS, DM (Neurology)", "LIC-NEU-1003", 22, 900, "B-305", 20),
        ("Dr. Sunita Rao", "sunita@hospital.com", "Orthopedics", "Joint Replacement & Sports Med", "MBBS, MS (Orthopedics)", "LIC-ORT-1004", 15, 750, "C-101", 15),
        ("Dr. Vikram Patel", "vikram@hospital.com", "General Medicine", "Internal & Preventive Medicine", "MBBS, MD (Internal Medicine)", "LIC-GEN-1005", 10, 500, "A-102", 15),
        ("Dr. Ananya Singh", "ananya@hospital.com", "Emergency Care", "Emergency & Trauma Medicine", "MBBS, MD (Emergency Med)", "LIC-EMG-1006", 9, 700, "ER-01", 10),
        ("Dr. Mohan Das", "mohan@hospital.com", "Cardiology", "Non-Invasive Cardiology", "MBBS, DNB (Cardiology)", "LIC-CAR-1007", 20, 750, "A-204", 15),
        ("Dr. Kavitha Nair", "kavitha@hospital.com", "Neurology", "Movement & Migraine Disorders", "MBBS, MD, DM (Neurology)", "LIC-NEU-1008", 14, 850, "B-309", 20),
        ("Dr. Marcus Chen", "marcus@hospital.com", "Orthopedics", "Spine & Arthroscopy", "MBBS, MS, MCh (Ortho)", "LIC-ORT-1009", 11, 800, "C-105", 15),
        ("Dr. Sofia Alverez", "sofia@hospital.com", "Pediatrics", "Pediatric Pulmonology", "MBBS, MD (Pediatrics)", "LIC-PED-1010", 8, 650, "A-110", 15),
        ("Dr. Liam O'Connor", "liam@hospital.com", "General Medicine", "Endocrinology & Metabolic Care", "MBBS, MD (General Med)", "LIC-GEN-1011", 16, 600, "A-105", 15),
        ("Dr. Hannah Brooks", "hannah@hospital.com", "Emergency Care", "Acute Critical Care", "MBBS, FACEM", "LIC-EMG-1012", 13, 750, "ER-02", 10),
    ]

    doctors = []
    for idx, (name, email, dept_name, spec, qual, lic, exp, fee, room, avg_m) in enumerate(doctors_data):
        u = User(
            email=email,
            full_name=name,
            phone=f"+1-555-020-{1000 + idx}",
            role="doctor",
            is_active=True,
        )
        u.set_password("Doctor@123")
        db.session.add(u)
        db.session.flush()

        doc = Doctor(
            user_id=u.id,
            department_id=dept_map[dept_name].id,
            specialization=spec,
            qualification=qual,
            license_number=lic,
            experience_years=exp,
            consultation_fee=fee,
            room_number=room,
            bio=f"{name} is a board-certified specialist in {spec} with {exp} years of clinical experience.",
            avg_consultation_minutes=avg_m,
            is_available_today=True,
        )
        db.session.add(doc)
        db.session.flush()
        doctors.append(doc)

        # Schedule Mon-Sun (0-6) so any day works smoothly for bookings & testing
        days = range(7) if dept_name == "Emergency Care" else range(6)
        for day in days:
            db.session.add(
                DoctorAvailability(
                    doctor_id=doc.id,
                    day_of_week=day,
                    start_time="08:00",
                    end_time="17:00",
                    slot_duration_minutes=30,
                    is_active=True,
                )
            )
        # Ensure Sunday is also active for primary doctors so weekend testing works
        if dept_name != "Emergency Care" and idx < 5:
            db.session.add(
                DoctorAvailability(
                    doctor_id=doc.id,
                    day_of_week=6,
                    start_time="09:00",
                    end_time="14:00",
                    slot_duration_minutes=30,
                    is_active=True,
                )
            )

    # 4. Patients (22 synthetic patients, first is primary demo patient)
    patient_names = [
        ("Alex Morgan", "patient@medicare.com", "1992-05-14", "Female", "O+", "None", "Mild Seasonal Asthma"),
        ("Jordan Taylor", "jordan.taylor@example.com", "1985-11-22", "Male", "A+", "Penicillin", "Hypertension"),
        ("Maya Lin", "maya.lin@example.com", "1998-03-08", "Female", "B+", "None", "None"),
        ("Ethan Brooks", "ethan.brooks@example.com", "1976-09-19", "Male", "AB+", "Sulfa drugs", "Type 2 Diabetes"),
        ("Nora Bennett", "nora.bennett@example.com", "1990-01-30", "Female", "O-", "Peanuts", "Migraine"),
        ("Caleb Foster", "caleb.foster@example.com", "2001-07-12", "Male", "A-", "None", "None"),
        ("Aria Patel", "aria.patel@example.com", "1988-12-03", "Female", "B-", "Dust mites", "Allergic Rhinitis"),
        ("Lucas Rivera", "lucas.rivera@example.com", "1969-04-25", "Male", "O+", "Aspirin", "Coronary Artery Disease"),
        ("Chloe Kim", "chloe.kim@example.com", "1995-08-17", "Female", "A+", "None", "None"),
        ("Owen Wright", "owen.wright@example.com", "1982-06-11", "Male", "B+", "Latex", "Lower Back Pain"),
        ("Zoe Hayes", "zoe.hayes@example.com", "2016-10-05", "Female", "O+", "None", "None"),
        ("Mason Reed", "mason.reed@example.com", "1979-02-28", "Male", "AB-", "None", "Hyperlipidemia"),
        ("Harper Ross", "harper.ross@example.com", "1993-11-14", "Female", "A+", "Shellfish", "None"),
        ("Elijah Ward", "elijah.ward@example.com", "1964-07-07", "Male", "O+", "None", "Osteoarthritis"),
        ("Layla Cooper", "layla.cooper@example.com", "1999-09-21", "Female", "B+", "None", "None"),
        ("Sebastian Bell", "sebastian.bell@example.com", "1987-03-16", "Male", "A-", "Ibuprofen", "Gastritis"),
        ("Grace Perry", "grace.perry@example.com", "1973-12-29", "Female", "O+", "None", "Hypothyroidism"),
        ("Henry Price", "henry.price@example.com", "1991-05-02", "Male", "B-", "None", "None"),
        ("Scarlett Long", "scarlett.long@example.com", "2004-01-18", "Female", "AB+", "None", "None"),
        ("Jack Hughes", "jack.hughes@example.com", "1984-10-27", "Male", "O+", "None", "Sleep Apnea"),
        ("Amelia Gray", "amelia.gray@example.com", "1996-06-09", "Female", "A+", "None", "None"),
        ("Daniel Cruz", "daniel.cruz@example.com", "1971-08-13", "Male", "B+", "None", "Hypertension"),
    ]

    patients = []
    for idx, (name, email, dob_str, gender, blood, allergies, chronic) in enumerate(patient_names):
        u = User(
            email=email,
            full_name=name,
            phone=f"+1-555-030-{2000 + idx}",
            role="patient",
            is_active=True,
        )
        u.set_password("Demo@123" if idx == 0 else "Patient@123")
        db.session.add(u)
        db.session.flush()

        p = Patient(
            user_id=u.id,
            patient_code=f"PAT-2026-{idx + 1:04d}",
            date_of_birth=date.fromisoformat(dob_str),
            gender=gender,
            blood_group=blood,
            address=f"{100 + idx * 7} Oakwood Avenue, Springfield",
            emergency_contact_name="Morgan Family Contact",
            emergency_contact_phone=f"+1-555-090-{3000 + idx}",
            allergies=allergies,
            chronic_conditions=chronic,
            insurance_provider="BlueCross HealthPlus" if idx % 2 == 0 else "Aetna Care",
            insurance_number=f"INS-{88000 + idx}",
        )
        db.session.add(p)
        db.session.flush()
        patients.append(p)

    # 5. Appointments across past, today, and future with diverse statuses
    appointments_spec = [
        # Past completed for demo patient & others
        (patients[0], doctors[0], today - timedelta(days=5), "09:00", "09:30", "09:00 AM - 09:30 AM", "Completed", "Annual cardiac screening and mild palpitations", "Normal sinus rhythm; continue healthy lifestyle."),
        (patients[0], doctors[4], today - timedelta(days=2), "10:00", "10:30", "10:00 AM - 10:30 AM", "Completed", "Seasonal fever and dry cough", "Viral upper respiratory infection; rest and hydration."),
        (patients[1], doctors[0], today - timedelta(days=3), "11:00", "11:30", "11:00 AM - 11:30 AM", "Completed", "Blood pressure checkup", "BP stabilized on current medication."),
        (patients[2], doctors[2], today - timedelta(days=4), "14:00", "14:30", "02:00 PM - 02:30 PM", "Completed", "Recurring tension headaches", "Stress-induced migraine; prescribed prophylaxis."),
        (patients[3], doctors[3], today - timedelta(days=1), "09:30", "10:00", "09:30 AM - 10:00 AM", "Cancelled", "Right knee stiffness", None),
        # Today's live queue appointments for Dr. Arjun Sharma (doctors[0])
        (patients[4], doctors[0], today, "09:00", "09:30", "09:00 AM - 09:30 AM", "Completed", "Post-ECG follow-up", "ECG normal, cleared for exercise."),
        (patients[5], doctors[0], today, "09:30", "10:00", "09:30 AM - 10:00 AM", "In Consultation", "Chest tightness on exertion", "Evaluating stress test history."),
        (patients[0], doctors[0], today, "10:00", "10:30", "10:00 AM - 10:30 AM", "Checked-In", "Follow-up blood pressure & lipid review", None),
        (patients[6], doctors[0], today, "10:30", "11:00", "10:30 AM - 11:00 AM", "Checked-In", "Routine cardiology review", None),
        (patients[7], doctors[0], today, "11:00", "11:30", "11:00 AM - 11:30 AM", "Confirmed", "Palpitations evaluation", None),
        # Today's appointments for other doctors
        (patients[8], doctors[1], today, "10:00", "10:30", "10:00 AM - 10:30 AM", "Checked-In", "Pediatric wellness & immunization", None),
        (patients[9], doctors[3], today, "11:30", "12:00", "11:30 AM - 12:00 PM", "Checked-In", "Lower back pain assessment", None),
        (patients[10], doctors[4], today, "14:00", "14:30", "02:00 PM - 02:30 PM", "Confirmed", "General wellness consultation", None),
        # Upcoming future appointments
        (patients[0], doctors[2], today + timedelta(days=2), "11:00", "11:30", "11:00 AM - 11:30 AM", "Confirmed", "Preventive neurology wellness check", None),
        (patients[11], doctors[0], today + timedelta(days=1), "09:00", "09:30", "09:00 AM - 09:30 AM", "Confirmed", "Cholesterol & cardiac consult", None),
        (patients[12], doctors[4], today + timedelta(days=3), "10:30", "11:00", "10:30 AM - 11:00 AM", "Pending", "Annual physical exam", None),
        (patients[13], doctors[3], today + timedelta(days=4), "15:00", "15:30", "03:00 PM - 03:30 PM", "Confirmed", "Knee osteoarthritis follow-up", None),
    ]

    created_appts = []
    for i, (pat, doc, dt, st, et, slot, status, symp, notes) in enumerate(appointments_spec):
        now = datetime.now(timezone.utc)
        appt = Appointment(
            appointment_code=f"APT-{dt.strftime('%Y%m%d')}-{1001 + i}",
            patient_id=pat.id,
            doctor_id=doc.id,
            department_id=doc.department_id,
            appointment_date=dt,
            time_slot=slot,
            start_time=st,
            end_time=et,
            status=status,
            visit_type="Follow-Up" if "follow-up" in symp.lower() else "In-Person",
            symptoms=symp,
            consultation_notes=notes,
            diagnosis="Routine clinical assessment" if status == "Completed" else None,
            checked_in_at=now if status in ("Checked-In", "In Consultation", "Completed") else None,
            started_at=now if status in ("In Consultation", "Completed") else None,
            completed_at=now if status == "Completed" else None,
        )
        db.session.add(appt)
        db.session.flush()
        created_appts.append(appt)

    # 6. Queue Entries for today's appointments
    queue_counters = {}
    for appt in created_appts:
        if appt.appointment_date == today and appt.status != "Cancelled":
            key = appt.doctor_id
            queue_counters[key] = queue_counters.get(key, 0) + 1
            q_num = queue_counters[key]
            q_status_map = {
                "Completed": "Completed",
                "In Consultation": "In consultation",
                "Checked-In": "Waiting",
                "Confirmed": "Waiting",
                "Pending": "Waiting",
            }
            q_status = q_status_map.get(appt.status, "Waiting")
            dept_code = appt.department.code if appt.department else "OPD"
            db.session.add(
                QueueEntry(
                    appointment_id=appt.id,
                    doctor_id=appt.doctor_id,
                    patient_id=appt.patient_id,
                    queue_date=today,
                    queue_number=q_num,
                    token_display=f"{dept_code}-{q_num:03d}",
                    status=q_status,
                    priority=0,
                    estimated_wait_minutes=0 if q_status in ("Completed", "In consultation") else q_num * 15,
                )
            )

    # 7. Sample Prescriptions & Items
    rx1 = Prescription(
        prescription_code="RX-2026-0001",
        appointment_id=created_appts[0].id,
        patient_id=patients[0].id,
        doctor_id=doctors[0].id,
        diagnosis="Mild Sinus Tachycardia - Benign",
        notes="Maintain hydration, limit caffeine, follow up in 3 months.",
        follow_up_date=today + timedelta(days=90),
    )
    db.session.add(rx1)
    db.session.flush()
    db.session.add_all(
        [
            PrescriptionItem(
                prescription_id=rx1.id,
                medication_name="Magnesium Glycinate",
                dosage="200 mg",
                frequency="Once daily at bedtime",
                duration="30 days",
                instructions="Take with water after dinner",
            ),
            PrescriptionItem(
                prescription_id=rx1.id,
                medication_name="Vitamin D3",
                dosage="2000 IU",
                frequency="Once daily",
                duration="60 days",
                instructions="Take with morning meal",
            ),
        ]
    )

    rx2 = Prescription(
        prescription_code="RX-2026-0002",
        appointment_id=created_appts[1].id,
        patient_id=patients[0].id,
        doctor_id=doctors[4].id,
        diagnosis="Acute Viral Upper Respiratory Infection",
        notes="Symptomatic care and adequate rest.",
        follow_up_date=today + timedelta(days=7),
    )
    db.session.add(rx2)
    db.session.flush()
    db.session.add(
        PrescriptionItem(
            prescription_id=rx2.id,
            medication_name="Acetaminophen",
            dosage="500 mg",
            frequency="Every 8 hours as needed",
            duration="5 days",
            instructions="Do not exceed 3000 mg in 24 hours",
        )
    )

    # 8. Sample Medical Records & Lab Tests
    db.session.add_all(
        [
            MedicalRecord(
                record_code="REC-2026-0001",
                patient_id=patients[0].id,
                doctor_id=doctors[0].id,
                appointment_id=created_appts[0].id,
                record_type="Consultation",
                title="Annual Cardiac Wellness Evaluation",
                summary="12-lead ECG normal. Blood pressure 118/76 mmHg. Resting heart rate 72 bpm.",
                vitals_json=json.dumps({"bp": "118/76 mmHg", "hr": "72 bpm", "temp": "98.4 F", "spo2": "99%"}),
            ),
            MedicalRecord(
                record_code="REC-2026-0002",
                patient_id=patients[0].id,
                doctor_id=doctors[4].id,
                appointment_id=created_appts[1].id,
                record_type="Vital Signs",
                title="Respiratory & Fever Triage",
                summary="Mild fever (100.2 F), clear lung fields on auscultation.",
                vitals_json=json.dumps({"bp": "116/74 mmHg", "hr": "84 bpm", "temp": "100.2 F", "spo2": "98%"}),
            ),
        ]
    )

    db.session.add_all(
        [
            LabTest(
                test_code="LAB-2026-0001",
                patient_id=patients[0].id,
                doctor_id=doctors[0].id,
                appointment_id=created_appts[0].id,
                test_name="Lipid Panel",
                category="Biochemistry",
                status="Completed",
                priority="Routine",
                result_value="Total Chol: 172 mg/dL, LDL: 94 mg/dL",
                reference_range="< 200 mg/dL",
                result_summary="Optimal lipid profile within normal reference limits.",
                completed_at=datetime.now(timezone.utc) - timedelta(days=4),
            ),
            LabTest(
                test_code="LAB-2026-0002",
                patient_id=patients[0].id,
                doctor_id=doctors[0].id,
                appointment_id=created_appts[7].id,
                test_name="Complete Blood Count (CBC)",
                category="Hematology",
                status="In Progress",
                priority="Routine",
                notes="Sample collected at Outpatient Lab Desk 2",
            ),
        ]
    )

    # 9. Notifications & Audit Logs
    db.session.add_all(
        [
            Notification(
                user_id=patients[0].user_id,
                title="Checked In to Cardiology Queue",
                message="You are checked in for today's appointment with Dr. Arjun Sharma. Track your live token in the portal.",
                type="queue",
            ),
            Notification(
                user_id=patients[0].user_id,
                title="Lab Report Ready: Lipid Panel",
                message="Your Lipid Panel results from Cardiology are now available in Medical Records.",
                type="clinical",
            ),
            Notification(
                user_id=doctors[0].user_id,
                title="Today's OPD Queue Active",
                message="You have 5 appointments scheduled for today with 2 patients currently waiting.",
                type="queue",
            ),
            AuditLog(
                actor_user_id=admin_user.id,
                actor_email=admin_user.email,
                actor_role="admin",
                action="SYSTEM_SEEDED",
                entity_type="system",
                details="Initialized MediCare Smart Hospital database with demo clinical data.",
            ),
        ]
    )

    db.session.commit()
    return True
