from datetime import date, timedelta
from sqlalchemy.orm import Session
from .models import (
    AmbulanceDriver,
    Appointment,
    BloodRequest,
    BloodStock,
    Doctor,
    DonationCamp,
    InsuranceScheme,
    MedicalReport,
    MedicationReminder,
    Medicine,
    Patient,
    PharmacyOrder,
    Prescription,
    SOSAlert,
    SystemFlag,
)


def seed_database(db: Session, force: bool = False) -> None:
    """Populate realistic Bengaluru/Karnataka clinical data only once on first initialization."""
    if not force:
        seeded_flag = db.query(SystemFlag).filter(SystemFlag.key == "initial_seed_done").first()
        if seeded_flag or db.query(Medicine).first() or db.query(Patient).first():
            if not seeded_flag:
                db.merge(SystemFlag(key="initial_seed_done", value="true"))
                db.commit()
            return

    today = date.today()
    today_str = today.isoformat()
    tomorrow_str = (today + timedelta(days=1)).isoformat()

    patient_primary = Patient(
        id=1,
        name="Aarav Deshmukh",
        age=34,
        gender="Male",
        phone="+91 98450 23145",
        email="aarav.deshmukh@bengaluru.in",
        abha_id="91-4821-7734-1092",
        blood_group="O+",
        allergies=["Penicillin", "Dust Mites"],
        chronic_conditions=["Mild Hypertension", "Pre-diabetic (HbA1c monitoring)"],
        emergency_contact_name="Meera Deshmukh (Spouse)",
        emergency_contact_phone="+91 98450 88210",
        address="Flat 402, Palm Grove Residency, 100 Feet Road, Indiranagar, Bengaluru 560038",
        city="Bengaluru, Karnataka",
        insurance_scheme="Ayushman Bharat PM-JAY",
    )
    patient_two = Patient(
        id=2,
        name="Kavya Nair",
        age=29,
        gender="Female",
        phone="+91 99001 44512",
        email="kavya.nair@blr.in",
        abha_id="91-6392-1180-4421",
        blood_group="B+",
        allergies=["Sulfa Drugs"],
        chronic_conditions=["Migraine"],
        emergency_contact_name="Ramesh Nair (Father)",
        emergency_contact_phone="+91 98451 11209",
        address="18th Main, HSR Layout Sector 2, Bengaluru 560102",
        city="Bengaluru, Karnataka",
        insurance_scheme="Star Health Medi Classic",
    )
    patient_three = Patient(
        id=3,
        name="Venkatesh Gowda",
        age=58,
        gender="Male",
        phone="+91 94480 67231",
        email="v.gowda@karnataka.in",
        abha_id="91-2204-8912-7763",
        blood_group="A-",
        allergies=["None Known"],
        chronic_conditions=["Type 2 Diabetes", "Coronary Artery Disease"],
        emergency_contact_name="Lakshmi Gowda (Spouse)",
        emergency_contact_phone="+91 94480 67232",
        address="4th Block, Jayanagar, Bengaluru 560011",
        city="Bengaluru, Karnataka",
        insurance_scheme="Karnataka Yashasvini",
    )
    db.add_all([patient_primary, patient_two, patient_three])
    db.flush()

    doctors = [
        Doctor(
            id=1,
            name="Dr. Ananya Rao",
            specialty="General Physician",
            qualifications="MBBS, MD (Internal Medicine)",
            registration_number="KMC-84921",
            hospital_name="CareSync Apollo Clinic, Indiranagar",
            locality="Indiranagar, Bengaluru",
            languages=["English", "Kannada", "Hindi"],
            consultation_fee_inr=600,
            availability_status="Online",
            rating=4.9,
            experience_years=12,
            accepted_schemes=["Ayushman Bharat PM-JAY", "Star Health Medi Classic", "HDFC ERGO Optima Secure", "ABHA Cashless"],
            slots=[
                {"id": "d1-s1", "date": today_str, "time": "11:30 AM", "is_booked": True},
                {"id": "d1-s2", "date": today_str, "time": "02:30 PM", "is_booked": False},
                {"id": "d1-s3", "date": today_str, "time": "04:00 PM", "is_booked": False},
                {"id": "d1-s4", "date": tomorrow_str, "time": "10:00 AM", "is_booked": False},
                {"id": "d1-s5", "date": tomorrow_str, "time": "11:30 AM", "is_booked": False},
            ],
        ),
        Doctor(
            id=2,
            name="Dr. Siddharth Hegde",
            specialty="Cardiologist",
            qualifications="MBBS, MD, DM (Cardiology)",
            registration_number="KMC-61204",
            hospital_name="Manipal Heart Institute, HAL Old Airport Rd",
            locality="HAL Airport Road, Bengaluru",
            languages=["English", "Kannada", "Tulu"],
            consultation_fee_inr=1200,
            availability_status="Online",
            rating=4.9,
            experience_years=17,
            accepted_schemes=["Ayushman Bharat PM-JAY", "HDFC ERGO Optima Secure", "CGHS Bengaluru", "ABHA Cashless"],
            slots=[
                {"id": "d2-s1", "date": today_str, "time": "03:00 PM", "is_booked": False},
                {"id": "d2-s2", "date": today_str, "time": "05:30 PM", "is_booked": False},
                {"id": "d2-s3", "date": tomorrow_str, "time": "09:30 AM", "is_booked": False},
                {"id": "d2-s4", "date": tomorrow_str, "time": "12:00 PM", "is_booked": False},
            ],
        ),
        Doctor(
            id=3,
            name="Dr. Priya Subramanian",
            specialty="Endocrinologist",
            qualifications="MBBS, MD, DM (Endocrinology)",
            registration_number="KMC-73190",
            hospital_name="Fortis Specialty Care, Bannerghatta Rd",
            locality="Bannerghatta Road, Bengaluru",
            languages=["English", "Tamil", "Kannada", "Hindi"],
            consultation_fee_inr=950,
            availability_status="In-Consultation",
            rating=4.8,
            experience_years=11,
            accepted_schemes=["Star Health Medi Classic", "HDFC ERGO Optima Secure", "ABHA Cashless"],
            slots=[
                {"id": "d3-s1", "date": today_str, "time": "04:30 PM", "is_booked": False},
                {"id": "d3-s2", "date": today_str, "time": "06:00 PM", "is_booked": False},
                {"id": "d3-s3", "date": tomorrow_str, "time": "10:30 AM", "is_booked": False},
            ],
        ),
        Doctor(
            id=4,
            name="Dr. Rohan Kulkarni",
            specialty="Pulmonologist",
            qualifications="MBBS, MD (Respiratory Medicine)",
            registration_number="KMC-79045",
            hospital_name="St. John's Medical Centre, Koramangala",
            locality="Koramangala, Bengaluru",
            languages=["English", "Kannada", "Marathi", "Hindi"],
            consultation_fee_inr=850,
            availability_status="Online",
            rating=4.7,
            experience_years=9,
            accepted_schemes=["Ayushman Bharat PM-JAY", "Karnataka Yashasvini", "Star Health Medi Classic"],
            slots=[
                {"id": "d4-s1", "date": today_str, "time": "01:30 PM", "is_booked": False},
                {"id": "d4-s2", "date": today_str, "time": "05:00 PM", "is_booked": False},
                {"id": "d4-s3", "date": tomorrow_str, "time": "11:00 AM", "is_booked": False},
            ],
        ),
        Doctor(
            id=5,
            name="Dr. Meenakshi Iyer",
            specialty="Dermatologist",
            qualifications="MBBS, MD (Dermatology, Venereology)",
            registration_number="KMC-88412",
            hospital_name="CareSync Skin & Wellness, Jayanagar",
            locality="Jayanagar, Bengaluru",
            languages=["English", "Tamil", "Kannada"],
            consultation_fee_inr=700,
            availability_status="Online",
            rating=4.8,
            experience_years=8,
            accepted_schemes=["Star Health Medi Classic", "ABHA Cashless"],
            slots=[
                {"id": "d5-s1", "date": today_str, "time": "03:30 PM", "is_booked": False},
                {"id": "d5-s2", "date": tomorrow_str, "time": "10:00 AM", "is_booked": False},
                {"id": "d5-s3", "date": tomorrow_str, "time": "04:00 PM", "is_booked": False},
            ],
        ),
        Doctor(
            id=6,
            name="Dr. Karthikeya Reddy",
            specialty="Pediatrician",
            qualifications="MBBS, MD (Pediatrics)",
            registration_number="KMC-69502",
            hospital_name="Cloudnine & Rainbow Care, Whitefield",
            locality="Whitefield, Bengaluru",
            languages=["English", "Telugu", "Kannada", "Hindi"],
            consultation_fee_inr=650,
            availability_status="Offline",
            rating=4.9,
            experience_years=14,
            accepted_schemes=["Ayushman Bharat PM-JAY", "Karnataka Yashasvini", "HDFC ERGO Optima Secure", "ABHA Cashless"],
            slots=[
                {"id": "d6-s1", "date": tomorrow_str, "time": "09:30 AM", "is_booked": False},
                {"id": "d6-s2", "date": tomorrow_str, "time": "11:30 AM", "is_booked": False},
                {"id": "d6-s3", "date": tomorrow_str, "time": "05:00 PM", "is_booked": False},
            ],
        ),
    ]
    db.add_all(doctors)
    db.flush()

    appointments = [
        Appointment(
            id=1,
            patient_id=1,
            doctor_id=1,
            slot_date=today_str,
            slot_time="11:30 AM",
            status="Scheduled",
            consultation_type="Video",
            symptoms_summary="Mild persistent fever (100.4°F) for 2 days with body ache and evening fatigue.",
            ai_pre_visit_brief="34M, ABHA verified. Reports 48h low-grade pyrexia (100.4°F) + myalgia. Known Penicillin allergy (avoid beta-lactams like Augmentin). Recent HbA1c 6.4% (pre-diabetic). Recommended: CBC, Dengue NS1 check if fever >3 days.",
            vitals={"bp": "132/84 mmHg", "hr": "86 bpm", "temp": "100.4 °F", "spo2": "98%"},
        ),
        Appointment(
            id=2,
            patient_id=2,
            doctor_id=1,
            slot_date=today_str,
            slot_time="12:15 PM",
            status="Scheduled",
            consultation_type="Video",
            symptoms_summary="Throbbing unilateral headache since yesterday morning with mild photophobia.",
            ai_pre_visit_brief="29F with history of migraine. Acute unilateral headache (24h) + light sensitivity. Allergy: Sulfa drugs. No fever or neck stiffness reported. Check hydration and trigger history.",
            vitals={"bp": "116/74 mmHg", "hr": "76 bpm", "temp": "98.4 °F", "spo2": "99%"},
        ),
        Appointment(
            id=3,
            patient_id=3,
            doctor_id=2,
            slot_date=today_str,
            slot_time="01:00 PM",
            status="Scheduled",
            consultation_type="In-Clinic",
            symptoms_summary="Routine post-angioplasty 3-month cardiac follow-up and morning BP review.",
            ai_pre_visit_brief="58M, T2DM + CAD. Quarterly cardiology review. Recent home BP readings averaging 138/86 mmHg. Bring lipid profile and renal function report.",
            vitals={"bp": "138/86 mmHg", "hr": "72 bpm", "temp": "98.2 °F", "spo2": "97%"},
        ),
    ]
    db.add_all(appointments)
    db.flush()

    prescriptions = [
        Prescription(
            id=1,
            appointment_id=None,
            patient_id=1,
            doctor_id=1,
            doctor_name="Dr. Ananya Rao",
            doctor_reg_no="KMC-84921",
            diagnosis="Viral Pyrexia & Vitamin D Insufficiency",
            items=[
                {
                    "medicine_name": "Dolo 650mg Tablet",
                    "dosage": "650 mg",
                    "frequency": "1-0-1 (SOS for fever)",
                    "duration": "5 Days",
                    "instructions": "After meals with warm water",
                },
                {
                    "medicine_name": "Pan-D Capsule",
                    "dosage": "40 mg / 30 mg",
                    "frequency": "1-0-0",
                    "duration": "7 Days",
                    "instructions": "30 mins before breakfast",
                },
                {
                    "medicine_name": "Shelcal 500mg Tablet",
                    "dosage": "500 mg + Vit D3",
                    "frequency": "0-1-0",
                    "duration": "30 Days",
                    "instructions": "After lunch",
                },
            ],
            notes="Hydrate with 2.5L fluids/day. Monitor temperature every 6 hours. Avoid penicillin-group antibiotics due to documented allergy.",
            issued_date=(today - timedelta(days=6)).isoformat(),
        ),
        Prescription(
            id=2,
            appointment_id=None,
            patient_id=1,
            doctor_id=2,
            doctor_name="Dr. Siddharth Hegde",
            doctor_reg_no="KMC-61204",
            diagnosis="Essential Hypertension (Stage 1) - Maintenance",
            items=[
                {
                    "medicine_name": "Telma 40mg Tablet",
                    "dosage": "40 mg",
                    "frequency": "1-0-0",
                    "duration": "30 Days",
                    "instructions": "Morning after breakfast",
                },
                {
                    "medicine_name": "Neurobion Forte Tablet",
                    "dosage": "1 Tab",
                    "frequency": "0-0-1",
                    "duration": "30 Days",
                    "instructions": "After dinner",
                },
            ],
            notes="Low-sodium diet (<5g salt/day). 30 mins brisk walking daily. Re-check BP weekly.",
            issued_date=(today - timedelta(days=24)).isoformat(),
        ),
    ]
    db.add_all(prescriptions)

    sample_cbc_lipid_report = """APOLLO DIAGNOSTICS BENGALURU - NABL ACCREDITED LAB
Patient: Aarav Deshmukh | Age/Sex: 34Y / M | ABHA: 91-4821-7734-1092
Referred By: Dr. Ananya Rao (KMC-84921)

COMPLETE BLOOD COUNT & METABOLIC PANEL:
Hemoglobin (Hb): 13.8 g/dL (Ref: 13.0 - 17.0)
Total Leukocyte Count (WBC): 11,400 /uL (Ref: 4,000 - 11,000) - HIGH
Platelet Count: 195,000 /uL (Ref: 150,000 - 450,000)
HbA1c (Glycated Hemoglobin): 6.4 % (Ref: < 5.7% Normal, 5.7-6.4% Prediabetes) - HIGH
Fasting Blood Glucose: 118 mg/dL (Ref: 70 - 100 mg/dL) - HIGH
LDL Cholesterol: 146 mg/dL (Ref: < 100 mg/dL) - HIGH
HDL Cholesterol: 44 mg/dL (Ref: > 40 mg/dL)
Vitamin D (25-OH): 18.2 ng/mL (Ref: 30 - 100 ng/mL) - LOW
Serum Creatinine: 0.94 mg/dL (Ref: 0.7 - 1.3 mg/dL)
TSH: 2.4 mIU/L (Ref: 0.4 - 4.5 mIU/L)"""

    sample_thyroid_report = """SRL DIAGNOSTICS INDIRANAGAR, BENGALURU
Patient: Aarav Deshmukh | ABHA: 91-4821-7734-1092

LIVER & KIDNEY SCREENING:
SGOT (AST): 28 U/L (Ref: 10 - 40 U/L)
SGPT (ALT): 32 U/L (Ref: 10 - 45 U/L)
Serum Potassium: 4.2 mEq/L (Ref: 3.5 - 5.1 mEq/L)
Serum Sodium: 139 mEq/L (Ref: 136 - 145 mEq/L)
eGFR: 98 mL/min/1.73m2 (Ref: > 90)"""

    reports = [
        MedicalReport(
            id=1,
            patient_id=1,
            title="Comprehensive Metabolic & CBC Panel",
            lab_name="Apollo Diagnostics, Indiranagar",
            report_date=(today - timedelta(days=4)).isoformat(),
            report_type="Blood & Lipid Panel",
            raw_text=sample_cbc_lipid_report,
        ),
        MedicalReport(
            id=2,
            patient_id=1,
            title="Renal & Liver Function Screening",
            lab_name="SRL Diagnostics, Koramangala",
            report_date=(today - timedelta(days=19)).isoformat(),
            report_type="Organ Function",
            raw_text=sample_thyroid_report,
        ),
    ]
    db.add_all(reports)

    reminders = [
        MedicationReminder(
            id=1,
            patient_id=1,
            title="Pan-D Capsule",
            dosage="40mg · Before Breakfast",
            schedule_time="08:00 AM",
            period="Morning",
            taken_today=True,
            reminder_type="Medication",
            sms_preview="CareSync Alert: Good morning Aarav! Take Pan-D (1 cap) 30 mins before breakfast.",
        ),
        MedicationReminder(
            id=2,
            patient_id=1,
            title="Telma 40mg Tablet",
            dosage="40mg · After Breakfast (BP Control)",
            schedule_time="09:00 AM",
            period="Morning",
            taken_today=False,
            reminder_type="Medication",
            sms_preview="CareSync Alert: Time for Telma 40mg after breakfast. Stay consistent for steady BP.",
        ),
        MedicationReminder(
            id=3,
            patient_id=1,
            title="Shelcal 500mg Tablet",
            dosage="500mg + D3 · After Lunch",
            schedule_time="01:30 PM",
            period="Afternoon",
            taken_today=False,
            reminder_type="Medication",
            sms_preview="CareSync Reminder: Take Shelcal 500mg with water after lunch.",
        ),
        MedicationReminder(
            id=4,
            patient_id=1,
            title="Fasting Blood Sugar & Lipid Repeat",
            dosage="Apollo Diagnostics Home Collection",
            schedule_time="07:30 AM (Tomorrow)",
            period="Diagnostic",
            taken_today=False,
            reminder_type="Diagnostic Test",
            sms_preview="CareSync Lab Alert: Fast for 10 hrs tonight. Phlebotomist arrives tomorrow at 7:30 AM.",
        ),
    ]
    db.add_all(reminders)

    drivers = [
        AmbulanceDriver(
            id=1,
            name="Manjunath Shetty",
            phone="+91 98455 77102",
            vehicle_number="KA-01-AG-4012",
            ambulance_type="ALS Cardiac ICU",
            base_location="Indiranagar 100ft Rd Standby",
            lat=12.9718,
            lng=77.6412,
            duty_status="Available",
        ),
        AmbulanceDriver(
            id=2,
            name="Syed Imran",
            phone="+91 97400 33891",
            vehicle_number="KA-03-EM-9104",
            ambulance_type="BLS Trauma Unit",
            base_location="Koramangala Sony World Junction",
            lat=12.9352,
            lng=77.6245,
            duty_status="Available",
        ),
    ]
    db.add_all(drivers)
    db.flush()

    initial_sos = SOSAlert(
        id=1,
        patient_id=3,
        driver_id=None,
        patient_name="Venkatesh Gowda",
        patient_phone="+91 94480 67231",
        blood_group="A-",
        allergies=["None Known"],
        chronic_conditions=["Type 2 Diabetes", "Coronary Artery Disease"],
        lat=12.9298,
        lng=77.5838,
        location_label="4th Block, Jayanagar Shopping Complex, Bengaluru",
        status="Active",
        distance_km=3.2,
        eta_minutes=8,
    )
    db.add(initial_sos)

    medicines = [
        Medicine(
            id=1,
            name="Dolo 650mg Tablet",
            generic_name="Paracetamol 650mg",
            category="Fever & Pain",
            manufacturer="Micro Labs Ltd (Bengaluru)",
            price_inr=33.0,
            mrp_inr=35.0,
            pack_size="Strip of 15 Tablets",
            requires_rx=False,
        ),
        Medicine(
            id=2,
            name="Pan-D Capsule",
            generic_name="Pantoprazole 40mg + Domperidone 30mg",
            category="Gastric Care",
            manufacturer="Alkem Laboratories",
            price_inr=188.0,
            mrp_inr=210.0,
            pack_size="Strip of 15 Capsules",
            requires_rx=True,
        ),
        Medicine(
            id=3,
            name="Telma 40mg Tablet",
            generic_name="Telmisartan 40mg",
            category="Cardiac & BP",
            manufacturer="Glenmark Pharmaceuticals",
            price_inr=218.0,
            mrp_inr=245.0,
            pack_size="Strip of 15 Tablets",
            requires_rx=True,
        ),
        Medicine(
            id=4,
            name="Shelcal 500mg Tablet",
            generic_name="Calcium 500mg + Vitamin D3 250 IU",
            category="Vitamins & Bone",
            manufacturer="Torrent Pharmaceuticals",
            price_inr=131.0,
            mrp_inr=144.0,
            pack_size="Strip of 15 Tablets",
            requires_rx=False,
        ),
        Medicine(
            id=5,
            name="Augmentin 625 Duo Tablet",
            generic_name="Amoxycillin 500mg + Clavulanic Acid 125mg",
            category="Antibiotics",
            manufacturer="GSK India",
            price_inr=201.0,
            mrp_inr=223.0,
            pack_size="Strip of 10 Tablets",
            requires_rx=True,
        ),
        Medicine(
            id=6,
            name="Glycomet-GP 1 Tablet",
            generic_name="Glimepiride 1mg + Metformin 500mg",
            category="Diabetes Care",
            manufacturer="USV Pvt Ltd",
            price_inr=142.0,
            mrp_inr=160.0,
            pack_size="Strip of 15 Tablets",
            requires_rx=True,
        ),
        Medicine(
            id=7,
            name="Montair LC Tablet",
            generic_name="Montelukast 10mg + Levocetirizine 5mg",
            category="Respiratory & Allergy",
            manufacturer="Cipla Ltd",
            price_inr=212.0,
            mrp_inr=238.0,
            pack_size="Strip of 15 Tablets",
            requires_rx=True,
        ),
        Medicine(
            id=8,
            name="Neurobion Forte Tablet",
            generic_name="Vitamin B-Complex Forte with B12",
            category="Vitamins & Nerve",
            manufacturer="Procter & Gamble Health",
            price_inr=41.0,
            mrp_inr=45.0,
            pack_size="Strip of 30 Tablets",
            requires_rx=False,
        ),
        Medicine(
            id=9,
            name="Allegra 120mg Tablet",
            generic_name="Fexofenadine 120mg",
            category="Allergy Relief",
            manufacturer="Sanofi India",
            price_inr=198.0,
            mrp_inr=220.0,
            pack_size="Strip of 10 Tablets",
            requires_rx=False,
        ),
        Medicine(
            id=10,
            name="Accu-Chek Active Test Strips",
            generic_name="Blood Glucose Monitoring Strips",
            category="Diagnostics & Devices",
            manufacturer="Roche Diabetes Care",
            price_inr=895.0,
            mrp_inr=1049.0,
            pack_size="Box of 50 Strips",
            requires_rx=False,
        ),
    ]
    db.add_all(medicines)

    blood_groups = [
        ("A+", 18, "Rotary TTK Blood Bank", "Indiranagar, Bengaluru", 6),
        ("A-", 4, "Lions Blood Bank", "Jayanagar, Bengaluru", 5),
        ("B+", 24, "Manipal Hospital Blood Centre", "HAL Airport Rd, Bengaluru", 6),
        ("B-", 6, "St. John's Blood Bank", "Koramangala, Bengaluru", 5),
        ("O+", 29, "Victoria Govt Blood Centre", "KR Market, Bengaluru", 8),
        ("O-", 2, "Rotary TTK Blood Bank", "Indiranagar, Bengaluru", 5),
        ("AB+", 11, "Narayana Health Blood Centre", "Bommasandra, Bengaluru", 5),
        ("AB-", 3, "Apollo Blood Bank", "Bannerghatta Rd, Bengaluru", 5),
    ]
    for idx, (bg, units, bank, loc, thresh) in enumerate(blood_groups, start=1):
        db.add(
            BloodStock(
                id=idx,
                blood_group=bg,
                units_available=units,
                bank_name=bank,
                locality=loc,
                critical_threshold=thresh,
                last_updated="Updated 12 mins ago",
            )
        )

    db.add(
        BloodRequest(
            id=1,
            blood_group="O-",
            units_needed=2,
            hospital_name="Manipal Hospital, HAL Old Airport Rd",
            requester_phone="+91 80 2502 4444",
            urgency="Critical",
            status="Broadcasted",
        )
    )

    camps = [
        DonationCamp(
            id=1,
            title="Indiranagar Tech & Community Blood Drive",
            organizer="Rotary TTK & CareSync Bengaluru",
            venue="Indiranagar Club Lawns, 12th Main",
            date=(today + timedelta(days=3)).isoformat(),
            time_range="09:00 AM – 03:30 PM",
            registered_count=48,
            is_registered=False,
        ),
        DonationCamp(
            id=2,
            title="Whitefield ITPL LifeSaver Camp",
            organizer="Indian Red Cross Society Karnataka",
            venue="ITPL Atrium Tower B, Whitefield",
            date=(today + timedelta(days=7)).isoformat(),
            time_range="10:00 AM – 04:00 PM",
            registered_count=92,
            is_registered=False,
        ),
        DonationCamp(
            id=3,
            title="Koramangala Sunday Mega Blood Camp",
            organizer="St. John's Medical College Hospital",
            venue="Koramangala 4th Block Community Hall",
            date=(today + timedelta(days=10)).isoformat(),
            time_range="08:30 AM – 02:00 PM",
            registered_count=64,
            is_registered=False,
        ),
    ]
    db.add_all(camps)

    schemes = [
        InsuranceScheme(
            id=1,
            name="Ayushman Bharat PM-JAY (AB-PMJAY)",
            provider_type="Government",
            tag="PM-JAY",
            coverage_amount_inr="₹5,00,000 / family / year",
            description="India's flagship national public health assurance scheme providing cashless secondary and tertiary hospitalization across empanelled Bengaluru & Karnataka hospitals.",
            eligibility="SECC-2011 eligible families & Karnataka Arogya Karnataka cardholders",
            benefits=[
                "Cashless hospitalization up to ₹5 Lakh",
                "Covers 1,949 medical & surgical packages",
                "Pre-existing diseases covered from Day 1",
                "3 days pre-hospitalization & 15 days post-hospitalization diagnostics",
            ],
            participating_hospitals=[
                "CareSync Apollo Clinic, Indiranagar",
                "Manipal Heart Institute, HAL Airport Rd",
                "St. John's Medical Centre, Koramangala",
                "Victoria Hospital, Bengaluru",
            ],
        ),
        InsuranceScheme(
            id=2,
            name="ABHA (Ayushman Bharat Health Account)",
            provider_type="Government",
            tag="ABHA Digital ID",
            coverage_amount_inr="Unified Health Records + Cashless OPD",
            description="14-digit unique digital health ID enabling seamless consent-based sharing of prescriptions, lab reports, and teleconsultation records across India.",
            eligibility="All Indian residents with Aadhaar or mobile number",
            benefits=[
                "Instant scan & share OPD queue token",
                "Interoperable digital health locker",
                "Linked to teleconsultation e-prescriptions",
                "Zero paperwork at ABDM-compliant clinics",
            ],
            participating_hospitals=[
                "CareSync Apollo Clinic, Indiranagar",
                "Fortis Specialty Care, Bannerghatta Rd",
                "CareSync Skin & Wellness, Jayanagar",
            ],
        ),
        InsuranceScheme(
            id=3,
            name="Karnataka Yashasvini Health Scheme",
            provider_type="Government",
            tag="State Scheme",
            coverage_amount_inr="₹5,00,000 / family",
            description="Government of Karnataka cooperative health assurance scheme offering cashless surgical and specialist care across network hospitals in Karnataka.",
            eligibility="Cooperative society members & rural/urban eligible residents of Karnataka",
            benefits=[
                "800+ surgical procedures covered",
                "Cashless ICU & cardiac care",
                "Discounted outpatient specialist consults",
            ],
            participating_hospitals=[
                "St. John's Medical Centre, Koramangala",
                "Cloudnine & Rainbow Care, Whitefield",
                "Narayana Health City, Bommasandra",
            ],
        ),
        InsuranceScheme(
            id=4,
            name="Star Health Medi Classic Insurance",
            provider_type="Private",
            tag="Private Cashless",
            coverage_amount_inr="₹3,00,000 – ₹15,00,000",
            description="Comprehensive individual and family health cover with extensive cashless hospital network across Bengaluru and teleconsultation reimbursement.",
            eligibility="Individuals aged 18–65 years & dependent children",
            benefits=[
                "Cashless hospitalization at 14,000+ network hospitals",
                "Covers modern treatments & day-care procedures",
                "200% automatic restoration of sum insured",
            ],
            participating_hospitals=[
                "CareSync Apollo Clinic, Indiranagar",
                "Fortis Specialty Care, Bannerghatta Rd",
                "St. John's Medical Centre, Koramangala",
                "CareSync Skin & Wellness, Jayanagar",
            ],
        ),
        InsuranceScheme(
            id=5,
            name="HDFC ERGO Optima Secure",
            provider_type="Private",
            tag="Private Cashless",
            coverage_amount_inr="₹5,00,000 – ₹2 Crore",
            description="2X coverage from Day 1 with zero-deduction consumables cover and cashless OPD specialist consultations.",
            eligibility="Indian residents aged 18–65 years",
            benefits=[
                "2X Secure benefit doubles base cover immediately",
                "Covers non-medical consumables & diagnostics",
                "Preventive health checkup every renewal",
            ],
            participating_hospitals=[
                "CareSync Apollo Clinic, Indiranagar",
                "Manipal Heart Institute, HAL Airport Rd",
                "Fortis Specialty Care, Bannerghatta Rd",
                "Cloudnine & Rainbow Care, Whitefield",
            ],
        ),
        InsuranceScheme(
            id=6,
            name="CGHS Bengaluru Wellness Scheme",
            provider_type="Government",
            tag="Central Govt",
            coverage_amount_inr="Cashless Empanelled Care",
            description="Central Government Health Scheme providing comprehensive medical care to Central Government employees, pensioners, and dependents in Bengaluru.",
            eligibility="CGHS Cardholders & Central Govt Pensioners",
            benefits=[
                "Cashless specialist consultation & diagnostics",
                "Subsidized/free pharmacy dispenses",
                "Emergency ambulance & ICU coverage",
            ],
            participating_hospitals=[
                "Manipal Heart Institute, HAL Airport Rd",
                "St. John's Medical Centre, Koramangala",
            ],
        ),
    ]
    db.add_all(schemes)
    db.merge(SystemFlag(key="initial_seed_done", value="true"))
    db.commit()


def reset_database(db: Session, target: str = "all", mode: str = "empty") -> dict:
    """Wipe database tables cleanly or restore realistic Bengaluru sample defaults."""
    from sqlalchemy.orm.attributes import flag_modified

    if mode == "empty":
        db.merge(SystemFlag(key="initial_seed_done", value="true"))
        if target in ("all", "activity", "patients"):
            db.query(PharmacyOrder).delete()
            db.query(Prescription).delete()
            db.query(Appointment).delete()
            db.query(MedicationReminder).delete()
            db.query(MedicalReport).delete()
            db.query(SOSAlert).delete()
        if target in ("all", "activity"):
            db.query(BloodRequest).delete()
            for doc in db.query(Doctor).all():
                doc.slots = [{**s, "is_booked": False} for s in (doc.slots or [])]
                flag_modified(doc, "slots")
            for drv in db.query(AmbulanceDriver).all():
                drv.duty_status = "Available"
        if target in ("all", "doctors"):
            db.query(PharmacyOrder).delete()
            db.query(Prescription).delete()
            db.query(Appointment).delete()
            db.query(Doctor).delete()
        if target in ("all", "ambulances"):
            db.query(SOSAlert).delete()
            db.query(AmbulanceDriver).delete()
        if target in ("all", "patients"):
            db.query(Patient).delete()
        db.commit()
        return {"status": "wiped", "target": target, "mode": mode}

    # mode == "default_seed": clean restore of sample Bengaluru clinical dataset
    db.query(PharmacyOrder).delete()
    db.query(Prescription).delete()
    db.query(Appointment).delete()
    db.query(MedicationReminder).delete()
    db.query(MedicalReport).delete()
    db.query(SOSAlert).delete()
    db.query(BloodRequest).delete()
    db.query(Patient).delete()
    db.query(Doctor).delete()
    db.query(AmbulanceDriver).delete()
    db.query(Medicine).delete()
    db.query(BloodStock).delete()
    db.query(DonationCamp).delete()
    db.query(InsuranceScheme).delete()
    db.commit()
    seed_database(db, force=True)
    return {"status": "restored_default_seed", "target": target, "mode": mode}
