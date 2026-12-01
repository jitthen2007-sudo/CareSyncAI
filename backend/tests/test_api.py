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
