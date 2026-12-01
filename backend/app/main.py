from contextlib import asynccontextmanager
from datetime import date, timedelta
import io
import math
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import Depends, FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader
from sqlalchemy import func
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

from .ai_service import analyze_symptoms, explain_medical_report
from .voice_agent import run_voice_agent
from .database import Base, SessionLocal, engine, get_db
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
)
from .schemas import (
    AIReportRequest,
    AISymptomRequest,
    AdminResetRequest,
    AmbulanceCreate,
    AmbulanceDriverOut,
    AppointmentCreate,
    AppointmentOut,
    AppointmentStatusUpdate,
    AuthEnterRoleRequest,
    BloodRequestCreate,
    BloodRequestOut,
    BloodStockOut,
    DoctorCreate,
    DoctorOut,
    DoctorSlotCreate,
    DoctorStatusUpdate,
    DonationCampOut,
    DriverStatusUpdate,
    InsuranceSchemeOut,
    MedicalReportOut,
    MedicineOut,
    PatientCreate,
    PatientOut,
    PharmacyOrderCreate,
    PharmacyOrderOut,
    PrescriptionCreate,
    PrescriptionOut,
    ReminderOut,
    SOSAcceptRequest,
    SOSActionUpdate,
    SOSCreate,
    SOSOut,
    VoiceAgentRequest,
)
from .seed import reset_database, seed_database

load_dotenv()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    # Lightweight SQLite migration guard for preferred_language column
    try:
        from sqlalchemy import text
        with engine.connect() as conn:
            cols = [row[1] for row in conn.execute(text("PRAGMA table_info(patients)"))]
            if cols and "preferred_language" not in cols:
                conn.execute(text("ALTER TABLE patients ADD COLUMN preferred_language VARCHAR(40) DEFAULT 'English'"))
                conn.commit()
    except Exception:
        pass
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title="CareSync Telemedicine & Emergency API",
    version="1.0.0",
    description="Bengaluru/Karnataka localized healthcare, telemedicine, AI triage, pharmacy, blood bank & SOS API.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def _enrich_appointment(appt: Appointment, db: Session) -> AppointmentOut:
    patient = db.query(Patient).filter(Patient.id == appt.patient_id).first()
    doctor = db.query(Doctor).filter(Doctor.id == appt.doctor_id).first()
    return AppointmentOut(
        id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        patient_name=patient.name if patient else "Patient",
        patient_age=patient.age if patient else None,
        patient_gender=patient.gender if patient else None,
        patient_abha_id=patient.abha_id if patient else None,
        patient_allergies=patient.allergies if patient else [],
        doctor_name=doctor.name if doctor else "Doctor",
        doctor_specialty=doctor.specialty if doctor else "",
        doctor_hospital=doctor.hospital_name if doctor else "",
        slot_date=appt.slot_date,
        slot_time=appt.slot_time,
        status=appt.status,
        consultation_type=appt.consultation_type,
        symptoms_summary=appt.symptoms_summary,
        ai_pre_visit_brief=appt.ai_pre_visit_brief,
        vitals=appt.vitals or {},
        created_at=appt.created_at,
    )


def _enrich_doctor(doc: Doctor) -> DoctorOut:
    return DoctorOut(
        id=doc.id,
        name=doc.name,
        specialty=doc.specialty,
        qualifications=doc.qualifications,
        registration_number=doc.registration_number,
        hospital_name=doc.hospital_name,
        locality=doc.locality,
        languages=doc.languages or [],
        consultation_fee_inr=doc.consultation_fee_inr,
        availability_status=doc.availability_status,
        is_online=(doc.availability_status == "Online"),
        rating=doc.rating,
        experience_years=doc.experience_years,
        accepted_schemes=doc.accepted_schemes or [],
        slots=doc.slots or [],
    )


def _enrich_sos(sos: SOSAlert, db: Session) -> SOSOut:
    driver = db.query(AmbulanceDriver).filter(AmbulanceDriver.id == sos.driver_id).first() if sos.driver_id else None
    return SOSOut(
        id=sos.id,
        patient_id=sos.patient_id,
        driver_id=sos.driver_id,
        driver_name=driver.name if driver else None,
        driver_vehicle=driver.vehicle_number if driver else None,
        driver_phone=driver.phone if driver else None,
        patient_name=sos.patient_name,
        patient_phone=sos.patient_phone,
        blood_group=sos.blood_group,
        allergies=sos.allergies or [],
        chronic_conditions=sos.chronic_conditions or [],
        lat=sos.lat,
        lng=sos.lng,
        location_label=sos.location_label,
        status=sos.status,
        distance_km=sos.distance_km,
        eta_minutes=sos.eta_minutes,
        created_at=sos.created_at,
    )


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "CareSync API", "region": "Bengaluru, IN"}


@app.get("/api/patients", response_model=List[PatientOut])
def list_patients(db: Session = Depends(get_db)):
    return db.query(Patient).order_by(Patient.id.asc()).all()


@app.post("/api/patients", response_model=PatientOut)
def create_or_update_patient(payload: PatientCreate, db: Session = Depends(get_db)):
    if payload.id:
        existing = db.query(Patient).filter(Patient.id == payload.id).first()
        if existing:
            for field, val in payload.model_dump(exclude={"id"}).items():
                setattr(existing, field, val)
            db.commit()
            db.refresh(existing)
            return existing

    patient = Patient(**payload.model_dump(exclude={"id"}))
    db.add(patient)
    db.commit()
    db.refresh(patient)
    return patient


@app.get("/api/patients/{patient_id}", response_model=PatientOut)
def get_patient(patient_id: int, db: Session = Depends(get_db)):
    patient = db.query(Patient).filter(Patient.id == patient_id).first()
    if not patient:
        raise HTTPException(status_code=404, detail="Patient not found")
    return patient


@app.get("/api/patients/{patient_id}/reminders", response_model=List[ReminderOut])
def list_reminders(patient_id: int, db: Session = Depends(get_db)):
    return db.query(MedicationReminder).filter(MedicationReminder.patient_id == patient_id).all()


@app.patch("/api/reminders/{reminder_id}/toggle", response_model=ReminderOut)
def toggle_reminder(reminder_id: int, db: Session = Depends(get_db)):
    reminder = db.query(MedicationReminder).filter(MedicationReminder.id == reminder_id).first()
    if not reminder:
        raise HTTPException(status_code=404, detail="Reminder not found")
    reminder.taken_today = not reminder.taken_today
    db.commit()
    db.refresh(reminder)
    return reminder


@app.get("/api/patients/{patient_id}/prescriptions", response_model=List[PrescriptionOut])
def list_patient_prescriptions(patient_id: int, db: Session = Depends(get_db)):
    return (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient_id)
        .order_by(Prescription.id.desc())
        .all()
    )


@app.get("/api/patients/{patient_id}/reports", response_model=List[MedicalReportOut])
def list_patient_reports(patient_id: int, db: Session = Depends(get_db)):
    return (
        db.query(MedicalReport)
        .filter(MedicalReport.patient_id == patient_id)
        .order_by(MedicalReport.id.desc())
        .all()
    )


@app.get("/api/doctors", response_model=List[DoctorOut])
def list_doctors(
    specialty: Optional[str] = Query(None),
    language: Optional[str] = Query(None),
    availability: Optional[str] = Query(None),
    scheme: Optional[str] = Query(None),
    max_fee: Optional[int] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    doctors = db.query(Doctor).order_by(Doctor.id.desc()).all()
    results: List[DoctorOut] = []
    for doc in doctors:
        if specialty and specialty != "All" and doc.specialty.lower() != specialty.lower():
            continue
        if availability and availability != "All" and doc.availability_status.lower() != availability.lower():
            continue
        if max_fee and doc.consultation_fee_inr > max_fee:
            continue
        if language and language != "All":
            if not any(lang.lower() == language.lower() for lang in (doc.languages or [])):
                continue
        if scheme and scheme != "All":
            if not any(scheme.lower() in s.lower() for s in (doc.accepted_schemes or [])):
                continue
        if search:
            q = search.lower()
            hay = f"{doc.name} {doc.specialty} {doc.hospital_name} {doc.locality}".lower()
            if q not in hay:
                continue
        results.append(_enrich_doctor(doc))
    results.sort(key=lambda d: (0 if d.is_online else 1, -d.id))
    return results


@app.post("/api/doctors", response_model=DoctorOut)
def create_or_update_doctor(payload: DoctorCreate, db: Session = Depends(get_db)):
    today_str = date.today().isoformat()
    built_slots = [
        {
            "id": f"custom-s{idx + 1}-{t.strip().replace(' ', '')}",
            "date": today_str,
            "time": t.strip(),
            "is_booked": False,
        }
        for idx, t in enumerate(payload.slot_times)
        if t.strip()
    ]
    data = payload.model_dump(exclude={"id", "slot_times"})
    if payload.id:
        existing = db.query(Doctor).filter(Doctor.id == payload.id).first()
        if existing:
            for field, val in data.items():
                setattr(existing, field, val)
            if built_slots:
                existing.slots = built_slots
                flag_modified(existing, "slots")
            db.commit()
            db.refresh(existing)
            return existing

    doc = Doctor(**data, rating=4.9, slots=built_slots)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return doc


@app.patch("/api/doctors/{doctor_id}/status", response_model=DoctorOut)
def update_doctor_status(doctor_id: int, payload: DoctorStatusUpdate, db: Session = Depends(get_db)):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    doc.availability_status = payload.availability_status
    db.commit()
    db.refresh(doc)
    return doc


@app.post("/api/doctors/{doctor_id}/slots", response_model=DoctorOut)
def add_doctor_slot(doctor_id: int, payload: DoctorSlotCreate, db: Session = Depends(get_db)):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    slots = list(doc.slots or [])
    new_slot = {
        "id": f"d{doctor_id}-s{len(slots) + 1}-{payload.time.replace(' ', '')}",
        "date": payload.date,
        "time": payload.time,
        "is_booked": False,
    }
    slots.append(new_slot)
    doc.slots = slots
    flag_modified(doc, "slots")
    db.commit()
    db.refresh(doc)
    return doc


@app.get("/api/appointments", response_model=List[AppointmentOut])
def list_appointments(
    patient_id: Optional[int] = Query(None),
    doctor_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(Appointment)
    if patient_id is not None:
        query = query.filter(Appointment.patient_id == patient_id)
    if doctor_id is not None:
        query = query.filter(Appointment.doctor_id == doctor_id)
    appts = query.order_by(Appointment.id.desc()).all()
    return [_enrich_appointment(a, db) for a in appts]


@app.post("/api/appointments", response_model=AppointmentOut)
async def create_appointment(payload: AppointmentCreate, db: Session = Depends(get_db)):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    if not patient or not doctor:
        raise HTTPException(status_code=404, detail="Patient or Doctor not found")

    if payload.slot_id:
        updated_slots = []
        for s in doctor.slots or []:
            if s.get("id") == payload.slot_id:
                if s.get("is_booked"):
                    raise HTTPException(status_code=409, detail="Selected slot is already booked")
                updated_slots.append({**s, "is_booked": True})
            else:
                updated_slots.append(s)
        doctor.slots = updated_slots
        flag_modified(doctor, "slots")

    symptoms = payload.symptoms_summary.strip() or "Routine specialist teleconsultation requested."
    ai_res = await analyze_symptoms(
        symptoms,
        {
            "age": patient.age,
            "gender": patient.gender,
            "allergies": patient.allergies,
            "chronic_conditions": patient.chronic_conditions,
        },
    )

    appt = Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        slot_date=payload.slot_date,
        slot_time=payload.slot_time,
        status="Scheduled",
        consultation_type=payload.consultation_type,
        symptoms_summary=symptoms,
        ai_pre_visit_brief=ai_res.get("structured_summary", symptoms),
        vitals={"bp": "126/80 mmHg", "hr": "78 bpm", "temp": "98.6 °F", "spo2": "99%"},
    )
    db.add(appt)
    db.commit()
    db.refresh(appt)
    return _enrich_appointment(appt, db)


@app.patch("/api/appointments/{appointment_id}/status", response_model=AppointmentOut)
def update_appointment_status(
    appointment_id: int,
    payload: AppointmentStatusUpdate,
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    appt.status = payload.status
    db.commit()
    db.refresh(appt)
    return _enrich_appointment(appt, db)


@app.post("/api/prescriptions", response_model=PrescriptionOut)
def create_prescription(payload: PrescriptionCreate, db: Session = Depends(get_db)):
    doctor = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not doctor or not patient:
        raise HTTPException(status_code=404, detail="Doctor or Patient not found")

    rx = Prescription(
        appointment_id=payload.appointment_id,
        patient_id=patient.id,
        doctor_id=doctor.id,
        doctor_name=doctor.name,
        doctor_reg_no=doctor.registration_number,
        diagnosis=payload.diagnosis,
        items=[item.model_dump() for item in payload.items],
        notes=payload.notes,
        issued_date=date.today().isoformat(),
    )
    db.add(rx)

    if payload.appointment_id:
        appt = db.query(Appointment).filter(Appointment.id == payload.appointment_id).first()
        if appt:
            appt.status = "Completed"

    db.commit()
    db.refresh(rx)
    return rx


@app.get("/api/ambulance/drivers", response_model=List[AmbulanceDriverOut])
def list_drivers(db: Session = Depends(get_db)):
    return db.query(AmbulanceDriver).order_by(AmbulanceDriver.id.desc()).all()


@app.post("/api/ambulances", response_model=AmbulanceDriverOut)
def create_or_update_ambulance(payload: AmbulanceCreate, db: Session = Depends(get_db)):
    data = payload.model_dump(exclude={"id"})
    if payload.id:
        existing = db.query(AmbulanceDriver).filter(AmbulanceDriver.id == payload.id).first()
        if existing:
            for field, val in data.items():
                setattr(existing, field, val)
            db.commit()
            db.refresh(existing)
            return existing

    drv = AmbulanceDriver(**data)
    db.add(drv)
    db.commit()
    db.refresh(drv)
    return drv


@app.post("/api/admin/reset-data")
def admin_reset_data(payload: AdminResetRequest, db: Session = Depends(get_db)):
    return reset_database(db, target=payload.target, mode=payload.mode)


@app.post("/api/auth/enter-role")
def auth_enter_role(payload: AuthEnterRoleRequest, db: Session = Depends(get_db)):
    """Find existing user by Name + Role (updating changed fields) or create a new live record."""
    clean_name = payload.name.strip()
    norm_role = "driver" if payload.role == "ambulance" else payload.role

    if norm_role == "patient":
        existing = (
            db.query(Patient)
            .filter(func.lower(Patient.name) == clean_name.lower())
            .first()
        )
        if existing:
            if payload.age is not None:
                existing.age = payload.age
            if payload.gender:
                existing.gender = payload.gender
            if payload.blood_group:
                existing.blood_group = payload.blood_group
            if payload.phone:
                existing.phone = payload.phone
            if payload.allergies is not None:
                existing.allergies = payload.allergies
            if payload.chronic_conditions is not None:
                existing.chronic_conditions = payload.chronic_conditions
            if payload.preferred_language:
                existing.preferred_language = payload.preferred_language
            if payload.insurance_scheme:
                existing.insurance_scheme = payload.insurance_scheme
            db.commit()
            db.refresh(existing)
            return {
                "id": existing.id,
                "name": existing.name,
                "role": "patient",
                "is_new": False,
                "profile": PatientOut.model_validate(existing).model_dump(),
            }

        created = Patient(
            name=clean_name,
            age=payload.age if payload.age is not None else 30,
            gender=payload.gender or "Male",
            phone=payload.phone or "+91 98450 00000",
            email=f"{clean_name.lower().replace(' ', '.')}@caresync.in",
            abha_id=f"91-{abs(hash(clean_name)) % 9000 + 1000}-{(abs(hash(clean_name)) // 7) % 9000 + 1000}-1024",
            blood_group=payload.blood_group or "O+",
            allergies=payload.allergies or [],
            chronic_conditions=payload.chronic_conditions or [],
            emergency_contact_name="Emergency Contact",
            emergency_contact_phone=payload.phone or "+91 98450 00000",
            address="Bengaluru, Karnataka",
            city="Bengaluru, Karnataka",
            insurance_scheme=payload.insurance_scheme or "None",
            preferred_language=payload.preferred_language or "English",
        )
        db.add(created)
        db.commit()
        db.refresh(created)
        return {
            "id": created.id,
            "name": created.name,
            "role": "patient",
            "is_new": True,
            "profile": PatientOut.model_validate(created).model_dump(),
        }

    if norm_role == "doctor":
        existing = (
            db.query(Doctor)
            .filter(func.lower(Doctor.name) == clean_name.lower())
            .first()
        )
        if existing:
            if payload.specialty:
                existing.specialty = payload.specialty
            if payload.registration_number:
                existing.registration_number = payload.registration_number
            if payload.hospital_name:
                existing.hospital_name = payload.hospital_name
            if payload.city:
                existing.locality = payload.city
            if payload.languages:
                existing.languages = payload.languages
            if payload.consultation_fee_inr is not None:
                existing.consultation_fee_inr = payload.consultation_fee_inr
            if payload.accepted_schemes is not None:
                existing.accepted_schemes = payload.accepted_schemes
            existing.availability_status = "Online"
            db.commit()
            db.refresh(existing)
            return {
                "id": existing.id,
                "name": existing.name,
                "role": "doctor",
                "is_new": False,
                "profile": DoctorOut.model_validate(existing).model_dump(),
            }

        today_str = date.today().isoformat()
        tomorrow_str = (date.today() + timedelta(days=1)).isoformat()
        default_slots = [
            {"id": f"doc-{abs(hash(clean_name)) % 9999}-1", "date": today_str, "time": "11:00 AM", "is_booked": False},
            {"id": f"doc-{abs(hash(clean_name)) % 9999}-2", "date": today_str, "time": "03:30 PM", "is_booked": False},
            {"id": f"doc-{abs(hash(clean_name)) % 9999}-3", "date": tomorrow_str, "time": "10:00 AM", "is_booked": False},
        ]
        created = Doctor(
            name=clean_name,
            specialty=payload.specialty or "General Physician",
            qualifications="MBBS, MD",
            registration_number=payload.registration_number or "KMC-2026-8841",
            hospital_name=payload.hospital_name or "CareSync Clinic, Bengaluru",
            locality=payload.city or "Bengaluru, Karnataka",
            languages=payload.languages or ["English", "Kannada"],
            consultation_fee_inr=payload.consultation_fee_inr if payload.consultation_fee_inr is not None else 500,
            availability_status="Online",
            rating=4.9,
            experience_years=8,
            accepted_schemes=payload.accepted_schemes or ["Ayushman Bharat (PM-JAY)"],
            slots=default_slots,
        )
        db.add(created)
        db.commit()
        db.refresh(created)
        return {
            "id": created.id,
            "name": created.name,
            "role": "doctor",
            "is_new": True,
            "profile": DoctorOut.model_validate(created).model_dump(),
        }

    # Ambulance Driver
    existing = (
        db.query(AmbulanceDriver)
        .filter(func.lower(AmbulanceDriver.name) == clean_name.lower())
        .first()
    )
    if existing:
        if payload.phone:
            existing.phone = payload.phone
        if payload.vehicle_number:
            existing.vehicle_number = payload.vehicle_number
        if payload.ambulance_type:
            existing.ambulance_type = payload.ambulance_type
        if payload.base_location:
            existing.base_location = payload.base_location
        existing.duty_status = "Available"
        db.commit()
        db.refresh(existing)
        return {
            "id": existing.id,
            "name": existing.name,
            "role": "driver",
            "is_new": False,
            "profile": AmbulanceDriverOut.model_validate(existing).model_dump(),
        }

    created = AmbulanceDriver(
        name=clean_name,
        phone=payload.phone or "+91 98455 00000",
        vehicle_number=payload.vehicle_number or "KA-01-AB-1234",
        ambulance_type=payload.ambulance_type or "Advanced Life Support (ALS)",
        base_location=payload.base_location or "RR Nagar / Kengeri, Bengaluru",
        lat=12.9718,
        lng=77.6412,
        duty_status="Available",
    )
    db.add(created)
    db.commit()
    db.refresh(created)
    return {
        "id": created.id,
        "name": created.name,
        "role": "driver",
        "is_new": True,
        "profile": AmbulanceDriverOut.model_validate(created).model_dump(),
    }


@app.patch("/api/ambulance/drivers/{driver_id}/status", response_model=AmbulanceDriverOut)
def update_driver_status(driver_id: int, payload: DriverStatusUpdate, db: Session = Depends(get_db)):
    driver = db.query(AmbulanceDriver).filter(AmbulanceDriver.id == driver_id).first()
    if not driver:
        raise HTTPException(status_code=404, detail="Driver not found")
    driver.duty_status = payload.duty_status
    db.commit()
    db.refresh(driver)
    return driver


@app.get("/api/sos", response_model=List[SOSOut])
def list_sos_alerts(db: Session = Depends(get_db)):
    alerts = db.query(SOSAlert).order_by(SOSAlert.id.desc()).all()
    return [_enrich_sos(a, db) for a in alerts]


@app.get("/api/sos/active", response_model=List[SOSOut])
def list_active_sos_alerts(db: Session = Depends(get_db)):
    alerts = (
        db.query(SOSAlert)
        .filter(SOSAlert.status != "Resolved")
        .order_by(SOSAlert.id.desc())
        .all()
    )
    return [_enrich_sos(a, db) for a in alerts]


@app.post("/api/sos", response_model=SOSOut)
@app.post("/api/sos/trigger", response_model=SOSOut)
def trigger_sos(payload: SOSCreate, db: Session = Depends(get_db)):
    patient = (
        db.query(Patient).filter(Patient.id == payload.patient_id).first()
        if payload.patient_id
        else None
    )
    if not patient and not payload.patient_name:
        patient = db.query(Patient).first()
    if not patient and not payload.patient_name:
        raise HTTPException(status_code=404, detail="Patient not found")

    driver = db.query(AmbulanceDriver).order_by(AmbulanceDriver.id.desc()).first()
    dist = _haversine_km(payload.lat, payload.lng, driver.lat, driver.lng) if driver else 2.1
    dist = max(dist, 1.4)
    eta = max(4, int(round(dist * 2.5)))

    sos = SOSAlert(
        patient_id=patient.id if patient else (payload.patient_id or 1),
        driver_id=None,
        patient_name=payload.patient_name or (patient.name if patient else "Patient"),
        patient_phone=payload.patient_phone or (patient.phone if patient else "+91 98450 00000"),
        blood_group=payload.blood_group or (patient.blood_group if patient else "O+"),
        allergies=payload.allergies if payload.allergies is not None else (patient.allergies if patient else []),
        chronic_conditions=(
            payload.chronic_conditions
            if payload.chronic_conditions is not None
            else (patient.chronic_conditions if patient else [])
        ),
        lat=payload.lat,
        lng=payload.lng,
        location_label=payload.location_label,
        status="Active",
        distance_km=dist,
        eta_minutes=eta,
    )
    db.add(sos)
    db.commit()
    db.refresh(sos)
    return _enrich_sos(sos, db)


@app.patch("/api/sos/{sos_id}", response_model=SOSOut)
def update_sos_alert(sos_id: int, payload: SOSActionUpdate, db: Session = Depends(get_db)):
    sos = db.query(SOSAlert).filter(SOSAlert.id == sos_id).first()
    if not sos:
        raise HTTPException(status_code=404, detail="SOS Alert not found")

    sos.status = payload.status
    sos.driver_id = payload.driver_id

    driver = db.query(AmbulanceDriver).filter(AmbulanceDriver.id == payload.driver_id).first()
    if driver:
        if payload.status == "Dispatched":
            driver.duty_status = "En Route"
            sos.eta_minutes = max(3, sos.eta_minutes - 2)
        elif payload.status == "Arrived":
            driver.duty_status = "Busy"
            sos.eta_minutes = 0
        elif payload.status == "Resolved":
            driver.duty_status = "Available"
            sos.eta_minutes = 0

    db.commit()
    db.refresh(sos)
    return _enrich_sos(sos, db)


@app.post("/api/sos/{sos_id}/accept", response_model=SOSOut)
def accept_sos_alert(sos_id: int, payload: SOSAcceptRequest, db: Session = Depends(get_db)):
    sos = db.query(SOSAlert).filter(SOSAlert.id == sos_id).first()
    if not sos:
        raise HTTPException(status_code=404, detail="SOS Alert not found")

    driver = (
        db.query(AmbulanceDriver).filter(AmbulanceDriver.id == payload.driver_id).first()
        if payload.driver_id
        else db.query(AmbulanceDriver).order_by(AmbulanceDriver.id.desc()).first()
    )
    sos.status = "Dispatched"
    if driver:
        sos.driver_id = driver.id
        driver.duty_status = "En Route"
    sos.eta_minutes = max(3, sos.eta_minutes - 2)
    db.commit()
    db.refresh(sos)
    return _enrich_sos(sos, db)


@app.get("/api/pharmacy/medicines", response_model=List[MedicineOut])
def list_medicines(
    category: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    meds = db.query(Medicine).all()
    results = []
    for m in meds:
        if category and category != "All" and m.category.lower() != category.lower():
            continue
        if search:
            q = search.lower()
            if q not in m.name.lower() and q not in m.generic_name.lower() and q not in m.category.lower():
                continue
        results.append(m)
    return results


@app.get("/api/pharmacy/orders", response_model=List[PharmacyOrderOut])
def list_orders(patient_id: int = Query(1), db: Session = Depends(get_db)):
    return (
        db.query(PharmacyOrder)
        .filter(PharmacyOrder.patient_id == patient_id)
        .order_by(PharmacyOrder.id.desc())
        .all()
    )


@app.post("/api/pharmacy/orders", response_model=PharmacyOrderOut)
def create_pharmacy_order(payload: PharmacyOrderCreate, db: Session = Depends(get_db)):
    if not payload.items:
        raise HTTPException(status_code=400, detail="Cart cannot be empty")
    total = round(sum(item.qty * item.price_inr for item in payload.items), 2)
    order = PharmacyOrder(
        patient_id=payload.patient_id,
        prescription_id=payload.prescription_id,
        items=[item.model_dump() for item in payload.items],
        total_inr=total,
        delivery_address=payload.delivery_address,
        status="Confirmed · Express Bengaluru Dispatch",
    )
    db.add(order)
    db.commit()
    db.refresh(order)
    return order


@app.get("/api/blood-bank/stock", response_model=List[BloodStockOut])
def list_blood_stock(db: Session = Depends(get_db)):
    return db.query(BloodStock).all()


@app.get("/api/blood-bank/requests", response_model=List[BloodRequestOut])
def list_blood_requests(db: Session = Depends(get_db)):
    return db.query(BloodRequest).order_by(BloodRequest.id.desc()).all()


@app.post("/api/blood-bank/requests", response_model=BloodRequestOut)
def create_blood_request(payload: BloodRequestCreate, db: Session = Depends(get_db)):
    req = BloodRequest(
        blood_group=payload.blood_group,
        units_needed=payload.units_needed,
        hospital_name=payload.hospital_name,
        requester_phone=payload.requester_phone,
        urgency=payload.urgency,
        status="Broadcasted to Bengaluru Donors & Banks",
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return req


@app.get("/api/blood-bank/camps", response_model=List[DonationCampOut])
def list_donation_camps(db: Session = Depends(get_db)):
    return db.query(DonationCamp).all()


@app.post("/api/blood-bank/camps/{camp_id}/register", response_model=DonationCampOut)
def toggle_camp_registration(camp_id: int, db: Session = Depends(get_db)):
    camp = db.query(DonationCamp).filter(DonationCamp.id == camp_id).first()
    if not camp:
        raise HTTPException(status_code=404, detail="Camp not found")
    if camp.is_registered:
        camp.is_registered = False
        camp.registered_count = max(0, camp.registered_count - 1)
    else:
        camp.is_registered = True
        camp.registered_count += 1
    db.commit()
    db.refresh(camp)
    return camp


@app.get("/api/insurance/schemes", response_model=List[InsuranceSchemeOut])
def list_insurance_schemes(
    provider_type: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    schemes = db.query(InsuranceScheme).all()
    results = []
    for s in schemes:
        if provider_type and provider_type != "All" and s.provider_type.lower() != provider_type.lower():
            continue
        if search:
            q = search.lower()
            hay = f"{s.name} {s.tag} {s.description} {' '.join(s.participating_hospitals or [])}".lower()
            if q not in hay:
                continue
        results.append(s)
    return results


@app.post("/api/ai/symptoms")
async def ai_symptom_triage(payload: AISymptomRequest, db: Session = Depends(get_db)):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    patient_ctx = (
        {
            "age": patient.age,
            "gender": patient.gender,
            "allergies": patient.allergies,
            "chronic_conditions": patient.chronic_conditions,
        }
        if patient
        else {}
    )
    analysis = await analyze_symptoms(payload.text, patient_ctx)
    rec_spec = analysis.get("recommended_specialty", "General Physician")

    matching_docs = db.query(Doctor).filter(Doctor.specialty == rec_spec).all()
    if not matching_docs:
        matching_docs = db.query(Doctor).limit(2).all()

    recommended_doctors = [
        {
            "id": d.id,
            "name": d.name,
            "specialty": d.specialty,
            "hospital_name": d.hospital_name,
            "consultation_fee_inr": d.consultation_fee_inr,
            "availability_status": d.availability_status,
            "next_slot": next((s for s in (d.slots or []) if not s.get("is_booked")), None),
        }
        for d in matching_docs
    ]

    return {**analysis, "recommended_doctors": recommended_doctors}


@app.post("/api/ai/explain-report")
@app.post("/api/explain-report")
async def ai_explain_report(payload: AIReportRequest, db: Session = Depends(get_db)):
    result = await explain_medical_report(payload.report_text)
    if payload.report_id:
        report = db.query(MedicalReport).filter(MedicalReport.id == payload.report_id).first()
        if report:
            report.ai_summary = result
            flag_modified(report, "ai_summary")
            db.commit()
    return result


@app.post("/api/voice-agent")
async def voice_agent_endpoint(payload: VoiceAgentRequest, db: Session = Depends(get_db)):
    return await run_voice_agent(
        db=db,
        message=payload.message,
        language=payload.language,
        patient_id=payload.patient_id,
        confirm_pending=payload.confirm_pending,
        pending_action=payload.pending_action,
        gps_lat=payload.gps_lat,
        gps_lng=payload.gps_lng,
    )


@app.post("/api/ai/explain-report-file")
async def ai_explain_report_file(file: UploadFile = File(...)):
    raw_bytes = await file.read()
    filename = (file.filename or "").lower()
    extracted_text = ""

    if filename.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(raw_bytes))
            extracted_text = "\n".join(page.extract_text() or "" for page in reader.pages)
        except Exception as exc:
            raise HTTPException(status_code=400, detail=f"Could not parse PDF: {exc}") from exc
    else:
        extracted_text = raw_bytes.decode("utf-8", errors="ignore")

    if len(extracted_text.strip()) < 5:
        raise HTTPException(
            status_code=400,
            detail="No readable text found in uploaded file. Please paste the lab report text or upload a text-based PDF.",
        )

    result = await explain_medical_report(extracted_text)
    result["extracted_preview"] = extracted_text[:500]
    return result
