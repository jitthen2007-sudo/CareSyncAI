from fastapi.testclient import TestClient
from app.main import app


def test_health_and_seeded_endpoints():
    with TestClient(app) as client:
        res = client.get("/api/health")
        assert res.status_code == 200
        assert res.json()["status"] == "ok"

        patient = client.get("/api/patients/1")
        assert patient.status_code == 200
        assert patient.json()["abha_id"] == "91-4821-7734-1092"
        assert "+91" in patient.json()["phone"]

        doctors = client.get("/api/doctors")
        assert doctors.status_code == 200
        assert len(doctors.json()) >= 6

        blood = client.get("/api/blood-bank/stock")
        assert blood.status_code == 200
        assert len(blood.json()) == 8

        schemes = client.get("/api/insurance/schemes")
        assert schemes.status_code == 200
        assert any("Ayushman Bharat" in s["name"] for s in schemes.json())


def test_ai_triage_and_report_explainer():
    with TestClient(app) as client:
        sym = client.post(
            "/api/ai/symptoms",
            json={"text": "I have had a high fever and body ache for 2 days", "patient_id": 1},
        )
        assert sym.status_code == 200
        data = sym.json()
        assert data["recommended_specialty"] == "General Physician"
        assert len(data["recommended_doctors"]) >= 1

        rep = client.post(
            "/api/ai/explain-report",
            json={
                "report_text": "Hemoglobin (Hb): 13.8 g/dL\nHbA1c: 6.4 %\nVitamin D: 18.2 ng/mL",
                "report_id": 1,
            },
        )
        assert rep.status_code == 200
        rep_data = rep.json()
        assert rep_data["abnormal_count"] >= 2
        assert "Medical Disclaimer" in rep_data["disclaimer"]


def test_booking_prescription_sos_pharmacy_flow():
    with TestClient(app) as client:
        docs = client.get("/api/doctors?specialty=Cardiologist").json()
        doc = docs[0]
        free_slot = next(s for s in doc["slots"] if not s["is_booked"])

        appt = client.post(
            "/api/appointments",
            json={
                "patient_id": 1,
                "doctor_id": doc["id"],
                "slot_id": free_slot["id"],
                "slot_date": free_slot["date"],
                "slot_time": free_slot["time"],
                "symptoms_summary": "Routine blood pressure review",
            },
        )
        assert appt.status_code == 200
        appt_id = appt.json()["id"]

        rx = client.post(
            "/api/prescriptions",
            json={
                "appointment_id": appt_id,
                "patient_id": 1,
                "doctor_id": doc["id"],
                "diagnosis": "Mild Hypertension",
                "items": [
                    {
                        "medicine_name": "Telma 40mg Tablet",
                        "dosage": "40 mg",
                        "frequency": "1-0-0",
                        "duration": "30 Days",
                        "instructions": "After breakfast",
                    }
                ],
                "notes": "Monitor BP weekly",
            },
        )
        assert rx.status_code == 200

        sos = client.post("/api/sos", json={"patient_id": 1, "lat": 12.9784, "lng": 77.6408})
        assert sos.status_code == 200
        sos_id = sos.json()["id"]
        assert sos.json()["status"] == "Active"

        dispatch = client.patch(f"/api/sos/{sos_id}", json={"driver_id": 1, "status": "Dispatched"})
        assert dispatch.status_code == 200
        assert dispatch.json()["status"] == "Dispatched"

        order = client.post(
            "/api/pharmacy/orders",
            json={
                "patient_id": 1,
                "items": [{"medicine_id": 1, "name": "Dolo 650mg Tablet", "qty": 2, "price_inr": 33.0}],
                "delivery_address": "Indiranagar, Bengaluru",
            },
        )
        assert order.status_code == 200
        assert order.json()["total_inr"] == 66.0


def test_sahayak_voice_agent_and_clinical_bridge():
    with TestClient(app) as client:
        # 1. Kannada symptom intake -> asks for confirmation + generates English Clinical Summary
        res = client.post(
            "/api/voice-agent",
            json={"message": "ನನಗೆ ಎರಡು ದಿನದಿಂದ ಜ್ವರ ಇದೆ", "language": "kn-IN", "patient_id": 1},
        )
        assert res.status_code == 200
        data = res.json()
        assert data["pending_confirmation"] is not None
        assert "Fever" in data["english_clinical_summary"]

        # 2. Confirm booking -> writes to DB
        confirm = client.post(
            "/api/voice-agent",
            json={
                "message": "ಹೌದು",
                "language": "kn-IN",
                "patient_id": 1,
                "confirm_pending": True,
                "pending_action": data["pending_confirmation"],
            },
        )
        assert confirm.status_code == 200
        assert confirm.json()["executed_tool"] == "book_consultation"

        # 3. Read prescription -> returns visual icon schedule cards
        rx = client.post(
            "/api/voice-agent",
            json={"message": "Read my medicines", "language": "en-IN", "patient_id": 1},
        )
        assert rx.status_code == 200
        assert rx.json()["executed_tool"] == "read_active_prescription"
        assert len(rx.json()["visual_cards"]) >= 1

        # 4. Set reminder
        rem = client.post(
            "/api/voice-agent",
            json={"message": "Set reminder for Dolo at 08:30 PM", "language": "en-IN", "patient_id": 1},
        )
        assert rem.status_code == 200
        assert rem.json()["executed_tool"] == "set_medication_reminder"

        # 5. Check blood availability
        blood = client.post(
            "/api/voice-agent",
            json={"message": "Check O- blood availability", "language": "en-IN", "patient_id": 1},
        )
        assert blood.status_code == 200
        assert blood.json()["executed_tool"] == "check_blood_availability"

        # 6. /api/explain-report direct alias
        exp = client.post(
            "/api/explain-report",
            json={"report_text": "HbA1c: 6.4 %\nHemoglobin: 13.8 g/dL"},
        )
        assert exp.status_code == 200
        assert any(b.get("status_label") == "Attention Needed" for b in exp.json()["biomarkers"])


def test_admin_reset_and_custom_profile_crud():
    with TestClient(app) as client:
        # 1. Wipe all data empty
        wipe = client.post("/api/admin/reset-data", json={"target": "all", "mode": "empty"})
        assert wipe.status_code == 200
        assert client.get("/api/patients").json() == []
        assert client.get("/api/doctors").json() == []
        assert client.get("/api/ambulance/drivers").json() == []

        # 2. Add custom patient, doctor, and ambulance
        p = client.post(
            "/api/patients",
            json={
                "name": "Ramesh Gowda",
                "age": 45,
                "gender": "Male",
                "blood_group": "B+",
                "allergies": ["Aspirin"],
                "chronic_conditions": ["Hypertension"],
                "preferred_language": "Kannada",
                "phone": "+91 98452 11002",
                "insurance_scheme": "Ayushman Bharat PM-JAY",
            },
        )
        assert p.status_code == 200
        assert p.json()["name"] == "Ramesh Gowda"

        d = client.post(
            "/api/doctors",
            json={
                "name": "Dr. Kavitha Shetty",
                "specialty": "Cardiologist",
                "registration_number": "NMC-77120",
                "languages": ["English", "Kannada"],
                "consultation_fee_inr": 800,
                "hospital_name": "CareSync Heart Clinic, Malleshwaram",
                "accepted_schemes": ["Ayushman Bharat PM-JAY"],
                "slot_times": ["10:00 AM", "04:00 PM"],
            },
        )
        assert d.status_code == 200
        assert len(d.json()["slots"]) == 2

        a = client.post(
            "/api/ambulances",
            json={
                "name": "Prakash Nair",
                "phone": "+91 98450 77889",
                "vehicle_number": "KA-05-AM-2026",
                "ambulance_type": "ALS Cardiac ICU",
                "base_location": "Malleshwaram Circle, Bengaluru",
                "duty_status": "Available",
            },
        )
        assert a.status_code == 200
        assert a.json()["vehicle_number"] == "KA-05-AM-2026"

        # 3. Restore default sample seed
        restore = client.post("/api/admin/reset-data", json={"target": "all", "mode": "default_seed"})
        assert restore.status_code == 200
        assert len(client.get("/api/patients").json()) >= 3
        assert len(client.get("/api/doctors").json()) >= 6
        assert len(client.get("/api/ambulance/drivers").json()) >= 2


def test_auth_enter_role_upsert():
    with TestClient(app) as client:
        # Create new Patient via name-first login
        p1 = client.post(
            "/api/auth/enter-role",
            json={
                "name": "Jitthen",
                "role": "patient",
                "age": 24,
                "gender": "Male",
                "blood_group": "B+",
                "phone": "+91 98450 99887",
                "preferred_language": "Kannada",
                "insurance_scheme": "Ayushman Bharat (PM-JAY)",
            },
        )
        assert p1.status_code == 200
        assert p1.json()["is_new"] is True
        pid = p1.json()["id"]

        # Re-enter with same name + role updates existing profile
        p2 = client.post(
            "/api/auth/enter-role",
            json={"name": "jitthen", "role": "patient", "blood_group": "O+"},
        )
        assert p2.status_code == 200
        assert p2.json()["is_new"] is False
        assert p2.json()["id"] == pid
        assert p2.json()["profile"]["blood_group"] == "O+"

        # Create Doctor via enter-role
        d1 = client.post(
            "/api/auth/enter-role",
            json={
                "name": "Dr. Jeeva",
                "role": "doctor",
                "specialty": "Neurologist",
                "registration_number": "KMC-2026-8841",
                "hospital_name": "CareSync Neuro Centre",
                "city": "Bengaluru",
                "languages": ["English", "Tamil"],
                "consultation_fee_inr": 700,
                "accepted_schemes": ["Star Health"],
            },
        )
        assert d1.status_code == 200
        assert d1.json()["role"] == "doctor"
        assert len(d1.json()["profile"]["slots"]) >= 3

        # Create Ambulance Driver via enter-role
        a1 = client.post(
            "/api/auth/enter-role",
            json={
                "name": "Ravi Kumar",
                "role": "ambulance",
                "phone": "+91 98455 12345",
                "vehicle_number": "KA-01-AB-1234",
                "ambulance_type": "Basic Life Support (BLS)",
                "base_location": "RR Nagar / Kengeri, Bengaluru",
            },
        )
        assert a1.status_code == 200
        assert a1.json()["role"] == "driver"
        assert a1.json()["profile"]["vehicle_number"] == "KA-01-AB-1234"

        # Verify /api/sos/trigger, /api/sos/active, and /api/sos/{id}/accept
        trig = client.post(
            "/api/sos/trigger",
            json={
                "patient_id": p1.json()["id"],
                "patient_name": "Jitthen",
                "blood_group": "O+",
                "lat": 12.9784,
                "lng": 77.6408,
            },
        )
        assert trig.status_code == 200
        sid = trig.json()["id"]
        active_list = client.get("/api/sos/active").json()
        assert any(s["id"] == sid for s in active_list)

        acc = client.post(
            f"/api/sos/{sid}/accept",
            json={"driver_id": a1.json()["id"]},
        )
        assert acc.status_code == 200
        assert acc.json()["status"] == "Dispatched"
        assert acc.json()["driver_name"] == "Ravi Kumar"
        assert acc.json()["driver_vehicle"] == "KA-01-AB-1234"
