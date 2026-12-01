from contextlib import asynccontextmanager
from datetime import date, timedelta
import hashlib
import io
import math
import secrets
import threading
from typing import List, Optional

from dotenv import load_dotenv
from fastapi import Body, Depends, FastAPI, File, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pypdf import PdfReader
from sqlalchemy import func, or_, text
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import flag_modified

from .ai_service import analyze_symptoms, explain_medical_report
from .database import Base, IS_SERVERLESS, SessionLocal, engine, get_db, is_sqlite
from .models import (
    AmbulanceDriver,
    Appointment,
    BloodRequest,
    BloodStock,
    Doctor,
    DonationCamp,
    Hospital,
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
    AppointmentAcceptRequest,
    AppointmentCreate,
    AppointmentOut,
    AppointmentStatusUpdate,
    AuthEnterRoleRequest,
    AuthLoginRequest,
    AuthSignupRequest,
    BloodRequestCreate,
    BloodRequestOut,
    BloodStockOut,
    DoctorCreate,
    DoctorOut,
    DoctorSlotCreate,
    DoctorStatusUpdate,
    DonationCampOut,
    DriverStatusUpdate,
    HospitalOut,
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
from .voice_agent import run_voice_agent

load_dotenv()


def _hash_password(password: str) -> str:
    salt = secrets.token_hex(8)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
    return f"{salt}${digest}"


def _verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or "$" not in stored_hash:
        return False
    salt, expected = stored_hash.split("$", 1)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000).hex()
    return secrets.compare_digest(digest, expected)


def _issue_token(role: str, user_id: int) -> str:
    return f"cs-{role}-{user_id}-{secrets.token_hex(12)}"


_db_init_lock = threading.Lock()
_db_initialized = False


def ensure_db_initialized(force: bool = False) -> None:
    global _db_initialized
    if _db_initialized and not force:
        return
    with _db_init_lock:
        if _db_initialized and not force:
            return
        Base.metadata.create_all(bind=engine)
        migrations = [
            ("patients", "password_hash", "VARCHAR(200) DEFAULT ''"),
            ("patients", "preferred_language", "VARCHAR(40) DEFAULT 'English'"),
            ("doctors", "password_hash", "VARCHAR(200) DEFAULT ''"),
            ("doctors", "hospital_id", "INTEGER"),
            ("appointments", "hospital_id", "INTEGER"),
            ("appointments", "preferred_language", "VARCHAR(40) DEFAULT 'English'"),
            ("appointments", "specialist_required", "VARCHAR(80) DEFAULT ''"),
            ("ambulance_drivers", "password_hash", "VARCHAR(200) DEFAULT ''"),
            ("ambulance_drivers", "hospital_id", "INTEGER"),
        ]
        try:
            with engine.connect() as conn:
                if is_sqlite:
                    for table, col, ddl in migrations:
                        cols = [r[1] for r in conn.execute(text(f"PRAGMA table_info({table})"))]
                        if cols and col not in cols:
                            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {col} {ddl}"))
                else:
                    for table, col, ddl in migrations:
                        conn.execute(text(f"ALTER TABLE {table} ADD COLUMN IF NOT EXISTS {col} {ddl}"))
                conn.commit()
        except Exception:
            pass
        db = SessionLocal()
        try:
            seed_database(db)
        finally:
            db.close()
        _db_initialized = True


@asynccontextmanager
async def lifespan(_app: FastAPI):
    ensure_db_initialized(force=True)
    yield


app = FastAPI(
    title="CareSync Telemedicine & Emergency API",
    version="2.0.0",
    description="Hospital-First multi-user healthcare, telemedicine, peer video, and emergency SOS API.",
    redirect_slashes=False,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_no_cache_headers(request: Request, call_next):
    if not _db_initialized:
        ensure_db_initialized()
    response = await call_next(request)
    if request.method in ("GET", "HEAD", "POST", "PATCH"):
        response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
    return response


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(a)), 1)


def _enrich_hospital(hosp: Hospital, db: Session) -> HospitalOut:
    rec_name = None
    if hosp.recommended_hospital_id:
        rec = db.query(Hospital).filter(Hospital.id == hosp.recommended_hospital_id).first()
        rec_name = rec.name if rec else None
    doc_count = db.query(Doctor).filter(Doctor.hospital_id == hosp.id).count()
    return HospitalOut(
        id=hosp.id,
        name=hosp.name,
        hospital_type=hosp.hospital_type,
        area=hosp.area,
        address=hosp.address,
        status=hosp.status,
        unavailable_reason=hosp.unavailable_reason or "",
        specialties=hosp.specialties or [],
        accepted_schemes=hosp.accepted_schemes or [],
        recommended_hospital_id=hosp.recommended_hospital_id,
        recommended_hospital_name=rec_name,
        doctor_count=doc_count,
    )


def _enrich_doctor(doc: Doctor) -> DoctorOut:
    return DoctorOut(
        id=doc.id,
        name=doc.name,
        hospital_id=doc.hospital_id,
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


def _enrich_appointment(appt: Appointment, db: Session) -> AppointmentOut:
    patient = db.query(Patient).filter(Patient.id == appt.patient_id).first()
    doctor = db.query(Doctor).filter(Doctor.id == appt.doctor_id).first()
    hosp_id = appt.hospital_id or (doctor.hospital_id if doctor else None)
    hospital = db.query(Hospital).filter(Hospital.id == hosp_id).first() if hosp_id else None
    hospital_name = hospital.name if hospital else (doctor.hospital_name if doctor else "")
    specialist_val = appt.specialist_required or (doctor.specialty if doctor else "")
    pref_lang = appt.preferred_language or (patient.preferred_language if patient else "English") or "English"
    return AppointmentOut(
        id=appt.id,
        patient_id=appt.patient_id,
        doctor_id=appt.doctor_id,
        hospital_id=hosp_id,
        hospital_name=hospital_name,
        patient_name=patient.name if patient else "Patient",
        patient_age=patient.age if patient else None,
        patient_gender=patient.gender if patient else None,
        patient_blood_group=patient.blood_group if patient else None,
        patient_abha_id=patient.abha_id if patient else None,
        patient_allergies=patient.allergies if patient else [],
        doctor_name=doctor.name if doctor else "Doctor",
        doctor_specialty=doctor.specialty if doctor else "",
        doctor_hospital=hospital_name,
        slot_date=appt.slot_date,
        slot_time=appt.slot_time,
        status=appt.status,
        consultation_type=appt.consultation_type,
        preferred_language=pref_lang,
        specialist_required=specialist_val,
        specialist_type=specialist_val,
        symptoms_summary=appt.symptoms_summary,
        ai_pre_visit_brief=appt.ai_pre_visit_brief,
        vitals=appt.vitals or {},
        created_at=appt.created_at,
    )


def _enrich_sos(sos: SOSAlert, db: Session) -> SOSOut:
    driver = db.query(AmbulanceDriver).filter(AmbulanceDriver.id == sos.driver_id).first() if sos.driver_id else None
    return SOSOut(
        id=sos.id,
        patient_id=sos.patient_id,
        driver_id=sos.driver_id,
        assigned_driver_id=sos.driver_id,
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
        address=sos.location_label,
        status=sos.status,
        distance_km=sos.distance_km,
        eta_minutes=sos.eta_minutes,
        created_at=sos.created_at,
    )


def _default_doctor_slots(seed_key: str) -> list:
    today_str = date.today().isoformat()
    tomorrow_str = (date.today() + timedelta(days=1)).isoformat()
    tag = abs(hash(seed_key)) % 9999
    return [
        {"id": f"doc-{tag}-1", "date": today_str, "time": "11:00 AM", "is_booked": False},
        {"id": f"doc-{tag}-2", "date": today_str, "time": "02:30 PM", "is_booked": False},
        {"id": f"doc-{tag}-3", "date": today_str, "time": "05:00 PM", "is_booked": False},
        {"id": f"doc-{tag}-4", "date": tomorrow_str, "time": "10:00 AM", "is_booked": False},
    ]


@app.get("/api/health")
def health_check():
    return {
        "status": "ok",
        "service": "CareSync API",
        "region": "Bengaluru, IN",
        "database": "postgresql" if not is_sqlite else "sqlite",
        "ephemeral_warning": bool(is_sqlite and IS_SERVERLESS),
    }


# -------------------- HOSPITALS DIRECTORY --------------------
@app.get("/api/hospitals", response_model=List[HospitalOut])
def list_hospitals(
    hospital_type: Optional[str] = Query(None),
    available_only: bool = Query(False),
    search: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    hospitals = db.query(Hospital).order_by(Hospital.id.asc()).all()
    results: List[HospitalOut] = []
    for h in hospitals:
        if hospital_type and hospital_type != "All" and h.hospital_type.lower() != hospital_type.lower():
            continue
        if available_only and h.status != "Available":
            continue
        if search:
            q = search.lower()
            hay = f"{h.name} {h.area} {' '.join(h.specialties or [])}".lower()
            if q not in hay:
                continue
        results.append(_enrich_hospital(h, db))
    return results


@app.get("/api/hospitals/{hospital_id}/doctors", response_model=List[DoctorOut])
def list_hospital_doctors(hospital_id: int, db: Session = Depends(get_db)):
    hosp = db.query(Hospital).filter(Hospital.id == hospital_id).first()
    if not hosp:
        raise HTTPException(status_code=404, detail="Hospital not found")
    docs = db.query(Doctor).filter(Doctor.hospital_id == hospital_id).order_by(Doctor.id.desc()).all()
    enriched = [_enrich_doctor(d) for d in docs]
    enriched.sort(key=lambda d: (0 if d.is_online else 1, -d.id))
    return enriched


# -------------------- AUTH: SIGN UP & LOG IN --------------------
@app.post("/api/auth/signup")
def auth_signup(payload: AuthSignupRequest, db: Session = Depends(get_db)):
    clean_name = payload.name.strip()
    norm_role = "driver" if payload.role == "ambulance" else payload.role
    pw_hash = _hash_password(payload.password)

    if norm_role == "patient":
        dup = db.query(Patient).filter(func.lower(Patient.name) == clean_name.lower()).first()
        if dup:
            raise HTTPException(status_code=409, detail="A Patient with this name already exists. Please Log In instead.")
        created = Patient(
            name=clean_name,
            password_hash=pw_hash,
            age=payload.age if payload.age is not None else 28,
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
        user_obj = {
            "id": created.id,
            "name": created.name,
            "role": "patient",
            "profile": PatientOut.model_validate(created).model_dump(),
        }
        return {"user": user_obj, "token": _issue_token("patient", created.id)}

    if norm_role == "doctor":
        dup = db.query(Doctor).filter(func.lower(Doctor.name) == clean_name.lower()).first()
        if dup:
            raise HTTPException(status_code=409, detail="A Doctor with this name already exists. Please Log In instead.")
        hosp = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first() if payload.hospital_id else None
        hosp_name = hosp.name if hosp else (payload.hospital_name or "CareSync Clinic, Bengaluru")
        hosp_area = hosp.area if hosp else (payload.city or "Bengaluru")
        hosp_schemes = hosp.accepted_schemes if hosp else ["Ayushman Bharat (PM-JAY)"]

        created = Doctor(
            name=clean_name,
            password_hash=pw_hash,
            hospital_id=hosp.id if hosp else None,
            specialty=payload.specialty or "General Physician",
            qualifications="MBBS, MD",
            registration_number=payload.registration_number or "KMC-2026-8841",
            hospital_name=hosp_name,
            locality=hosp_area,
            languages=payload.languages or ["English", "Kannada"],
            consultation_fee_inr=payload.consultation_fee_inr if payload.consultation_fee_inr is not None else 500,
            availability_status="Online",
            rating=4.9,
            experience_years=8,
            accepted_schemes=payload.accepted_schemes or hosp_schemes,
            slots=_default_doctor_slots(clean_name),
        )
        db.add(created)
        db.commit()
        db.refresh(created)
        user_obj = {
            "id": created.id,
            "name": created.name,
            "role": "doctor",
            "profile": _enrich_doctor(created).model_dump(),
        }
        return {"user": user_obj, "token": _issue_token("doctor", created.id)}

    dup = db.query(AmbulanceDriver).filter(func.lower(AmbulanceDriver.name) == clean_name.lower()).first()
    if dup:
        raise HTTPException(status_code=409, detail="An Ambulance Driver with this name already exists. Please Log In instead.")
    hosp = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first() if payload.hospital_id else None
    base_loc = payload.base_location or (f"{hosp.name}, {hosp.area}" if hosp else "Bengaluru")

    created = AmbulanceDriver(
        name=clean_name,
        password_hash=pw_hash,
        hospital_id=hosp.id if hosp else None,
        phone=payload.phone or "+91 98455 00000",
        vehicle_number=payload.vehicle_number or "KA-01-AB-1234",
        ambulance_type=payload.ambulance_type or "Advanced Life Support (ALS)",
        base_location=base_loc,
        lat=12.9718,
        lng=77.6412,
        duty_status="Available",
    )
    db.add(created)
    db.commit()
    db.refresh(created)
    user_obj = {
        "id": created.id,
        "name": created.name,
        "role": "driver",
        "profile": AmbulanceDriverOut.model_validate(created).model_dump(),
    }
    return {"user": user_obj, "token": _issue_token("driver", created.id)}


@app.post("/api/auth/login")
def auth_login(payload: AuthLoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    norm_role = "driver" if payload.role == "ambulance" else payload.role

    if norm_role == "patient":
        user = (
            db.query(Patient)
            .filter(or_(func.lower(Patient.name) == ident.lower(), Patient.phone == ident))
            .first()
        )
        if not user or not _verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Invalid patient name/phone or password/PIN.")
        return {
            "user": {"id": user.id, "name": user.name, "role": "patient", "profile": PatientOut.model_validate(user).model_dump()},
            "token": _issue_token("patient", user.id),
        }

    if norm_role == "doctor":
        user = (
            db.query(Doctor)
            .filter(or_(func.lower(Doctor.name) == ident.lower(), func.lower(Doctor.registration_number) == ident.lower()))
            .first()
        )
        if not user or not _verify_password(payload.password, user.password_hash):
            raise HTTPException(status_code=401, detail="Invalid doctor name/NMC ID or password/PIN.")
        user.availability_status = "Online"
        db.commit()
        db.refresh(user)
        return {
            "user": {"id": user.id, "name": user.name, "role": "doctor", "profile": _enrich_doctor(user).model_dump()},
            "token": _issue_token("doctor", user.id),
        }

    user = (
        db.query(AmbulanceDriver)
        .filter(or_(func.lower(AmbulanceDriver.name) == ident.lower(), AmbulanceDriver.phone == ident, func.lower(AmbulanceDriver.vehicle_number) == ident.lower()))
        .first()
    )
    if not user or not _verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid driver name/phone or password/PIN.")
    return {
        "user": {"id": user.id, "name": user.name, "role": "driver", "profile": AmbulanceDriverOut.model_validate(user).model_dump()},
        "token": _issue_token("driver", user.id),
    }


@app.post("/api/auth/enter-role")
def auth_enter_role(payload: AuthEnterRoleRequest, db: Session = Depends(get_db)):
    """Upsert user by Name + Role (used for quick profile sync)."""
    clean_name = payload.name.strip()
    norm_role = "driver" if payload.role == "ambulance" else payload.role

    if norm_role == "patient":
        existing = db.query(Patient).filter(func.lower(Patient.name) == clean_name.lower()).first()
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
            return {"id": existing.id, "name": existing.name, "role": "patient", "is_new": False, "profile": PatientOut.model_validate(existing).model_dump()}

        created = Patient(
            name=clean_name,
            age=payload.age if payload.age is not None else 28,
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
        return {"id": created.id, "name": created.name, "role": "patient", "is_new": True, "profile": PatientOut.model_validate(created).model_dump()}

    if norm_role == "doctor":
        existing = db.query(Doctor).filter(func.lower(Doctor.name) == clean_name.lower()).first()
        hosp = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first() if payload.hospital_id else None
        if existing:
            if hosp:
                existing.hospital_id = hosp.id
                existing.hospital_name = hosp.name
                existing.locality = hosp.area
            if payload.specialty:
                existing.specialty = payload.specialty
            if payload.registration_number:
                existing.registration_number = payload.registration_number
            if payload.languages:
                existing.languages = payload.languages
            if payload.consultation_fee_inr is not None:
                existing.consultation_fee_inr = payload.consultation_fee_inr
            if payload.accepted_schemes is not None:
                existing.accepted_schemes = payload.accepted_schemes
            existing.availability_status = "Online"
            db.commit()
            db.refresh(existing)
            return {"id": existing.id, "name": existing.name, "role": "doctor", "is_new": False, "profile": _enrich_doctor(existing).model_dump()}

        created = Doctor(
            name=clean_name,
            hospital_id=hosp.id if hosp else None,
            specialty=payload.specialty or "General Physician",
            qualifications="MBBS, MD",
            registration_number=payload.registration_number or "KMC-2026-8841",
            hospital_name=hosp.name if hosp else (payload.hospital_name or "CareSync Clinic, Bengaluru"),
            locality=hosp.area if hosp else (payload.city or "Bengaluru, Karnataka"),
            languages=payload.languages or ["English", "Kannada"],
            consultation_fee_inr=payload.consultation_fee_inr if payload.consultation_fee_inr is not None else 500,
            availability_status="Online",
            rating=4.9,
            experience_years=8,
            accepted_schemes=payload.accepted_schemes or ["Ayushman Bharat (PM-JAY)"],
            slots=_default_doctor_slots(clean_name),
        )
        db.add(created)
        db.commit()
        db.refresh(created)
        return {"id": created.id, "name": created.name, "role": "doctor", "is_new": True, "profile": _enrich_doctor(created).model_dump()}

    existing = db.query(AmbulanceDriver).filter(func.lower(AmbulanceDriver.name) == clean_name.lower()).first()
    hosp = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first() if payload.hospital_id else None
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
        return {"id": existing.id, "name": existing.name, "role": "driver", "is_new": False, "profile": AmbulanceDriverOut.model_validate(existing).model_dump()}

    created = AmbulanceDriver(
        name=clean_name,
        hospital_id=hosp.id if hosp else None,
        phone=payload.phone or "+91 98455 00000",
        vehicle_number=payload.vehicle_number or "KA-01-AB-1234",
        ambulance_type=payload.ambulance_type or "Advanced Life Support (ALS)",
        base_location=payload.base_location or (hosp.area if hosp else "RR Nagar / Kengeri, Bengaluru"),
        lat=12.9718,
        lng=77.6412,
        duty_status="Available",
    )
    db.add(created)
    db.commit()
    db.refresh(created)
    return {"id": created.id, "name": created.name, "role": "driver", "is_new": True, "profile": AmbulanceDriverOut.model_validate(created).model_dump()}


# -------------------- PATIENTS & VAULT --------------------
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


@app.get("/api/prescriptions", response_model=List[PrescriptionOut])
def list_prescriptions_query(patient_id: int = Query(...), db: Session = Depends(get_db)):
    return (
        db.query(Prescription)
        .filter(Prescription.patient_id == patient_id)
        .order_by(Prescription.id.desc())
        .all()
    )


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


# -------------------- DOCTORS & BOOKING --------------------
@app.get("/api/doctors", response_model=List[DoctorOut])
def list_doctors(
    hospital_id: Optional[int] = Query(None),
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
        if hospital_id is not None and doc.hospital_id != hospital_id:
            continue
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
    hosp = db.query(Hospital).filter(Hospital.id == payload.hospital_id).first() if payload.hospital_id else None
    data = payload.model_dump(exclude={"id", "slot_times"})
    if hosp:
        data["hospital_name"] = hosp.name
        data["locality"] = hosp.area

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
            return _enrich_doctor(existing)

    doc = Doctor(**data, rating=4.9, slots=built_slots)
    db.add(doc)
    db.commit()
    db.refresh(doc)
    return _enrich_doctor(doc)


@app.patch("/api/doctors/{doctor_id}/status", response_model=DoctorOut)
def update_doctor_status(doctor_id: int, payload: DoctorStatusUpdate, db: Session = Depends(get_db)):
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found")
    doc.availability_status = payload.availability_status
    db.commit()
    db.refresh(doc)
    return _enrich_doctor(doc)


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
    return _enrich_doctor(doc)


# -------------------- APPOINTMENTS (STRICT SLOT LOCKING) --------------------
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

    # Prevent Double-Booking on exact (doctor_id, slot_date, slot_time)
    existing_appt = (
        db.query(Appointment)
        .filter(
            Appointment.doctor_id == payload.doctor_id,
            Appointment.slot_date == payload.slot_date,
            Appointment.slot_time == payload.slot_time,
            Appointment.status != "Cancelled",
        )
        .first()
    )
    if existing_appt:
        raise HTTPException(status_code=409, detail="This time slot was just booked by another patient. Please pick another open slot.")

    if payload.slot_id:
        updated_slots = []
        for s in doctor.slots or []:
            if s.get("id") == payload.slot_id:
                if s.get("is_booked"):
                    raise HTTPException(status_code=409, detail="Selected slot is already booked.")
                updated_slots.append({**s, "is_booked": True})
            else:
                updated_slots.append(s)
        doctor.slots = updated_slots
        flag_modified(doctor, "slots")

    symptoms = (payload.symptoms_summary or payload.symptoms or "").strip() or "Teleconsultation requested."
    ai_res = await analyze_symptoms(
        symptoms,
        {
            "age": patient.age,
            "gender": patient.gender,
            "allergies": patient.allergies,
            "chronic_conditions": patient.chronic_conditions,
        },
    )

    pref_lang = (payload.preferred_language or patient.preferred_language or "English").strip() or "English"
    spec_req = (payload.specialist_required or payload.specialist_type or doctor.specialty or "").strip()

    appt = Appointment(
        patient_id=patient.id,
        doctor_id=doctor.id,
        hospital_id=payload.hospital_id or doctor.hospital_id,
        slot_date=payload.slot_date,
        slot_time=payload.slot_time,
        status="pending",
        consultation_type=payload.consultation_type,
        preferred_language=pref_lang,
        specialist_required=spec_req,
        symptoms_summary=symptoms,
        ai_pre_visit_brief=ai_res.get("structured_summary", symptoms),
        vitals={"bp": "124/80 mmHg", "hr": "78 bpm", "temp": "98.6 °F", "spo2": "99%"},
    )
    db.add(appt)
    db.commit()
    db.refresh(appt)
    return _enrich_appointment(appt, db)


@app.post("/api/appointments/{appointment_id}/accept", response_model=AppointmentOut)
def accept_appointment(
    appointment_id: int,
    payload: Optional[AppointmentAcceptRequest] = Body(default=None),
    db: Session = Depends(get_db),
):
    appt = db.query(Appointment).filter(Appointment.id == appointment_id).first()
    if not appt:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if payload and payload.doctor_id is not None and appt.doctor_id != payload.doctor_id:
        raise HTTPException(status_code=403, detail="This appointment belongs to another doctor.")
    appt.status = "accepted"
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


# -------------------- E-PRESCRIPTIONS --------------------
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


# -------------------- AMBULANCE & ATOMIC SOS DISPATCH --------------------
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
def list_active_sos_alerts(
    driver_id: Optional[int] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(SOSAlert)
    if driver_id is not None:
        query = query.filter(
            or_(
                func.lower(SOSAlert.status) == "active",
                (SOSAlert.driver_id == driver_id) & (func.lower(SOSAlert.status) != "resolved"),
            )
        )
    else:
        query = query.filter(func.lower(SOSAlert.status) != "resolved")
    alerts = query.order_by(SOSAlert.id.desc()).all()
    return [_enrich_sos(a, db) for a in alerts]


@app.post("/api/sos", response_model=SOSOut)
@app.post("/api/sos/trigger", response_model=SOSOut)
def trigger_sos(payload: SOSCreate, db: Session = Depends(get_db)):
    patient = db.query(Patient).filter(Patient.id == payload.patient_id).first()
    if not patient and not payload.patient_name:
        raise HTTPException(status_code=404, detail="Patient not found")

    driver = db.query(AmbulanceDriver).order_by(AmbulanceDriver.id.desc()).first()
    dist = _haversine_km(payload.lat, payload.lng, driver.lat, driver.lng) if driver else 2.1
    dist = max(dist, 1.4)
    eta = max(4, int(round(dist * 2.5)))
    loc_text = (payload.address or payload.location_label or "Bengaluru Live GPS").strip()

    sos = SOSAlert(
        patient_id=patient.id if patient else payload.patient_id,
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
        location_label=loc_text,
        status="active",
        distance_km=dist,
        eta_minutes=eta,
    )
    db.add(sos)
    db.commit()
    db.refresh(sos)
    return _enrich_sos(sos, db)


@app.post("/api/sos/{sos_id}/accept", response_model=SOSOut)
def accept_sos_alert(sos_id: int, payload: SOSAcceptRequest, db: Session = Depends(get_db)):
    """Atomically claim an Active SOS alert so only one ambulance driver can accept it."""
    driver = db.query(AmbulanceDriver).filter(AmbulanceDriver.id == payload.driver_id).first()
    if not driver:
        raise HTTPException(status_code=404, detail="Ambulance driver not found")

    updated = (
        db.query(SOSAlert)
        .filter(
            SOSAlert.id == sos_id,
            func.lower(SOSAlert.status) == "active",
            SOSAlert.driver_id.is_(None),
        )
        .update({"status": "accepted", "driver_id": driver.id}, synchronize_session=False)
    )
    if updated == 0:
        existing = db.query(SOSAlert).filter(SOSAlert.id == sos_id).first()
        if not existing:
            raise HTTPException(status_code=404, detail="SOS Alert not found")
        raise HTTPException(status_code=409, detail="This SOS alert has already been claimed by another ambulance driver.")

    driver.duty_status = "En Route"
    db.commit()
    sos = db.query(SOSAlert).filter(SOSAlert.id == sos_id).first()
    if sos and sos.eta_minutes > 3:
        sos.eta_minutes = max(3, sos.eta_minutes - 2)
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
    norm_status = payload.status.lower()
    if driver:
        if norm_status in ("accepted", "dispatched"):
            driver.duty_status = "En Route"
            sos.eta_minutes = max(3, sos.eta_minutes - 2)
        elif norm_status == "arrived":
            driver.duty_status = "Busy"
            sos.eta_minutes = 0
        elif norm_status == "resolved":
            driver.duty_status = "Available"
            sos.eta_minutes = 0

    db.commit()
    db.refresh(sos)
    return _enrich_sos(sos, db)


# -------------------- ADMIN RESET --------------------
@app.post("/api/admin/reset-data")
def admin_reset_data(payload: AdminResetRequest, db: Session = Depends(get_db)):
    return reset_database(db, target=payload.target, mode=payload.mode)


# -------------------- ONLINE PHARMACY --------------------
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
def list_orders(patient_id: int = Query(...), db: Session = Depends(get_db)):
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


# -------------------- BLOOD BANK & DONATION CAMPS --------------------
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


# -------------------- INSURANCE & GOVT SCHEMES --------------------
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


# -------------------- UNIFIED AGENTIC AI & VOICE ASSISTANT --------------------
@app.post("/api/ai/symptoms")
async def ai_symptom_triage(payload: AISymptomRequest, db: Session = Depends(get_db)):
    patient = (
        db.query(Patient).filter(Patient.id == payload.patient_id).first()
        if payload.patient_id
        else None
    )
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
