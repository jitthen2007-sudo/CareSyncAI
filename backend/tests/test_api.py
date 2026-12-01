from fastapi.testclient import TestClient
from app.main import app


def test_hospitals_seeded_and_zero_fake_users():
    with TestClient(app) as client:
        # Clean slate reset -> hospitals remain, zero fake users
        client.post("/api/admin/reset-data", json={"target": "all", "mode": "default_seed"})

        assert client.get("/api/patients").json() == []
        assert client.get("/api/doctors").json() == []
        assert client.get("/api/ambulance/drivers").json() == []

        hospitals_res = client.get("/api/hospitals")
        assert hospitals_res.headers.get("cache-control") == "no-store, no-cache, must-revalidate, max-age=0"
        hospitals = hospitals_res.json()
        assert len(hospitals) == 8
        atreum = next(h for h in hospitals if "Atreum" in h["name"])
        assert atreum["status"] == "Unavailable"
        assert "SPARSH" in (atreum["recommended_hospital_name"] or "")

        jayadeva = next(h for h in hospitals if "Jayadeva" in h["name"])
        assert jayadeva["status"] == "Unavailable"


def test_signup_login_hospital_doctors_slot_lock_and_atomic_sos():
    with TestClient(app) as client:
        client.post("/api/admin/reset-data", json={"target": "all", "mode": "default_seed"})

        # 1. Sign Up Patient A & Patient B
        p_a = client.post(
            "/api/auth/signup",
            json={
                "name": "Jitthen",
                "password": "1234",
                "role": "patient",
                "age": 24,
                "gender": "Male",
                "blood_group": "O+",
                "phone": "+91 98450 11111",
                "preferred_language": "Kannada",
                "insurance_scheme": "Ayushman Bharat (PM-JAY)",
            },
        )
        assert p_a.status_code == 200
        pid_a = p_a.json()["user"]["id"]

        p_b = client.post(
            "/api/auth/signup",
            json={
                "name": "Ananya",
                "password": "5678",
                "role": "patient",
                "age": 26,
                "gender": "Female",
                "blood_group": "B+",
                "phone": "+91 98450 22222",
            },
        )
        assert p_b.status_code == 200
        pid_b = p_b.json()["user"]["id"]

        # Log In Patient A with wrong PIN -> 401, right PIN -> 200
        bad_login = client.post(
            "/api/auth/login",
            json={"identifier": "Jitthen", "password": "9999", "role": "patient"},
        )
        assert bad_login.status_code == 401
        good_login = client.post(
            "/api/auth/login",
            json={"identifier": "Jitthen", "password": "1234", "role": "patient"},
        )
        assert good_login.status_code == 200
        assert good_login.json()["user"]["id"] == pid_a

        # 2. Sign Up Doctor under SPARSH Hospital (id=5)
        doc_res = client.post(
            "/api/auth/signup",
            json={
                "name": "Dr. Jeeva",
                "password": "4321",
                "role": "doctor",
                "hospital_id": 5,
                "specialty": "Cardiologist",
                "registration_number": "KMC-2026-8841",
                "languages": ["English", "Kannada"],
                "consultation_fee_inr": 400,
            },
        )
        assert doc_res.status_code == 200
        did = doc_res.json()["user"]["id"]

        hosp_docs = client.get("/api/hospitals/5/doctors").json()
        assert len(hosp_docs) == 1
        assert hosp_docs[0]["id"] == did
        assert hosp_docs[0]["is_online"] is True

        # 3. Slot Locking & Language/Specialist Preferences + Doctor Accept flow
        slot0 = hosp_docs[0]["slots"][0]
        b1 = client.post(
            "/api/appointments",
            json={
                "patient_id": pid_a,
                "doctor_id": did,
                "hospital_id": 5,
                "slot_id": slot0["id"],
                "slot_date": slot0["date"],
                "slot_time": slot0["time"],
                "preferred_language": "Kannada",
                "specialist_required": "Cardiologist",
                "symptoms_summary": "High fever",
            },
        )
        assert b1.status_code == 200
        b1_data = b1.json()
        assert b1_data["status"] == "pending"
        assert b1_data["preferred_language"] == "Kannada"
        assert b1_data["specialist_required"] == "Cardiologist"
        assert b1_data["patient_blood_group"] == "O+"
        assert "SPARSH" in (b1_data["hospital_name"] or "")

        acc = client.post(f"/api/appointments/{b1_data['id']}/accept", json={"doctor_id": did})
        assert acc.status_code == 200
        assert acc.json()["status"] == "accepted"

        b2 = client.post(
            "/api/appointments",
            json={
                "patient_id": pid_b,
                "doctor_id": did,
                "hospital_id": 5,
                "slot_id": slot0["id"],
                "slot_date": slot0["date"],
                "slot_time": slot0["time"],
                "symptoms_summary": "Headache",
            },
        )
        assert b2.status_code == 409

        # Patient-scoped & Doctor-scoped appointment queries
        assert len(client.get(f"/api/appointments?patient_id={pid_a}").json()) == 1
        assert len(client.get(f"/api/appointments?patient_id={pid_b}").json()) == 0
        appts_res = client.get(f"/api/appointments?doctor_id={did}")
        assert appts_res.headers.get("cache-control") == "no-store, no-cache, must-revalidate, max-age=0"
        doc_appts = appts_res.json()
        assert len(doc_appts) == 1
        assert doc_appts[0]["status"] == "accepted"

        # 4. Two Ambulance Drivers sign up -> Atomic SOS Claiming
        drv1 = client.post(
            "/api/auth/signup",
            json={
                "name": "Driver One",
                "password": "1111",
                "role": "driver",
                "hospital_id": 5,
                "phone": "+91 98455 11111",
                "vehicle_number": "KA-01-AB-1111",
                "ambulance_type": "Advanced Life Support (ALS)",
            },
        ).json()["user"]["id"]
        drv2 = client.post(
            "/api/auth/signup",
            json={
                "name": "Driver Two",
                "password": "2222",
                "role": "driver",
                "hospital_id": 1,
                "phone": "+91 98455 22222",
                "vehicle_number": "KA-01-AB-2222",
                "ambulance_type": "Basic Life Support (BLS)",
            },
        ).json()["user"]["id"]

        sos = client.post(
            "/api/sos/trigger",
            json={
                "patient_id": pid_a,
                "lat": 12.9279,
                "lng": 77.5204,
                "address": "RR Nagar, Bengaluru",
                "status": "active",
            },
        )
        assert sos.status_code == 200
        assert sos.json()["status"] == "active"
        sid = sos.json()["id"]

        active_for_drv1 = client.get(f"/api/sos/active?driver_id={drv1}").json()
        assert any(a["id"] == sid for a in active_for_drv1)

        claim1 = client.post(f"/api/sos/{sid}/accept", json={"driver_id": drv1})
        assert claim1.status_code == 200
        assert claim1.json()["driver_id"] == drv1
        assert claim1.json()["assigned_driver_id"] == drv1
        assert claim1.json()["status"] == "accepted"

        # Assigned driver still sees accepted alert in /api/sos/active?driver_id=...
        post_claim_drv1 = client.get(f"/api/sos/active?driver_id={drv1}").json()
        assert any(a["id"] == sid and a["status"] == "accepted" for a in post_claim_drv1)

        # Second driver trying to claim same SOS receives 409 Conflict
        claim2 = client.post(f"/api/sos/{sid}/accept", json={"driver_id": drv2})
        assert claim2.status_code == 409


def test_ai_sahayak_and_report_explainer():
    with TestClient(app) as client:
        exp = client.post(
            "/api/explain-report",
            json={"report_text": "Hemoglobin (Hb): 13.8 g/dL\nHbA1c: 6.4 %\nVitamin D: 18.2 ng/mL"},
        )
        assert exp.status_code == 200
        assert exp.json()["abnormal_count"] >= 2
        assert "Medical Disclaimer" in exp.json()["disclaimer"]
