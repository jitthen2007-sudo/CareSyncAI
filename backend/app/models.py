from datetime import datetime
from sqlalchemy import Boolean, Column, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from .database import Base


class Hospital(Base):
    __tablename__ = "hospitals"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(160), nullable=False)
    hospital_type = Column(String(30), nullable=False)  # Government | Private
    area = Column(String(140), nullable=False)
    address = Column(String(255), nullable=False)
    status = Column(String(30), default="Available")  # Available | Unavailable
    unavailable_reason = Column(String(160), default="")
    specialties = Column(JSON, default=list)
    accepted_schemes = Column(JSON, default=list)
    recommended_hospital_id = Column(Integer, nullable=True)


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    password_hash = Column(String(200), nullable=False, default="")
    age = Column(Integer, nullable=False)
    gender = Column(String(20), nullable=False)
    phone = Column(String(20), nullable=False)
    email = Column(String(120), nullable=False)
    abha_id = Column(String(30), nullable=False)
    blood_group = Column(String(10), nullable=False)
    allergies = Column(JSON, default=list)
    chronic_conditions = Column(JSON, default=list)
    emergency_contact_name = Column(String(120), nullable=False)
    emergency_contact_phone = Column(String(20), nullable=False)
    address = Column(String(255), nullable=False)
    city = Column(String(80), default="Bengaluru, Karnataka")
    insurance_scheme = Column(String(120), default="Ayushman Bharat PM-JAY")
    preferred_language = Column(String(40), default="English")


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    password_hash = Column(String(200), nullable=False, default="")
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)
    specialty = Column(String(80), nullable=False, index=True)
    qualifications = Column(String(160), nullable=False)
    registration_number = Column(String(40), nullable=False)
    hospital_name = Column(String(160), nullable=False)
    locality = Column(String(100), nullable=False)
    languages = Column(JSON, default=list)
    consultation_fee_inr = Column(Integer, nullable=False)
    availability_status = Column(String(30), default="Online")
    rating = Column(Float, default=4.9)
    experience_years = Column(Integer, default=8)
    accepted_schemes = Column(JSON, default=list)
    slots = Column(JSON, default=list)

    @property
    def is_online(self) -> bool:
        return self.availability_status == "Online"


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)
    slot_date = Column(String(20), nullable=False)
    slot_time = Column(String(20), nullable=False)
    status = Column(String(30), default="pending")
    consultation_type = Column(String(30), default="Video")
    preferred_language = Column(String(40), default="English")
    specialist_required = Column(String(80), default="")
    symptoms_summary = Column(Text, default="")
    ai_pre_visit_brief = Column(Text, default="")
    vitals = Column(JSON, default=dict)
    created_at = Column(DateTime, default=datetime.utcnow)


class Prescription(Base):
    __tablename__ = "prescriptions"

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    doctor_name = Column(String(120), nullable=False)
    doctor_reg_no = Column(String(40), nullable=False)
    diagnosis = Column(String(255), nullable=False)
    items = Column(JSON, default=list)
    notes = Column(Text, default="")
    issued_date = Column(String(20), nullable=False)


class MedicalReport(Base):
    __tablename__ = "medical_reports"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    title = Column(String(160), nullable=False)
    lab_name = Column(String(160), nullable=False)
    report_date = Column(String(20), nullable=False)
    report_type = Column(String(60), nullable=False)
    raw_text = Column(Text, nullable=False)
    ai_summary = Column(JSON, nullable=True)


class MedicationReminder(Base):
    __tablename__ = "medication_reminders"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    title = Column(String(160), nullable=False)
    dosage = Column(String(80), nullable=False)
    schedule_time = Column(String(20), nullable=False)
    period = Column(String(30), nullable=False)
    taken_today = Column(Boolean, default=False)
    reminder_type = Column(String(30), default="Medication")
    sms_preview = Column(String(255), nullable=False)


class AmbulanceDriver(Base):
    __tablename__ = "ambulance_drivers"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    password_hash = Column(String(200), nullable=False, default="")
    hospital_id = Column(Integer, ForeignKey("hospitals.id"), nullable=True)
    phone = Column(String(20), nullable=False)
    vehicle_number = Column(String(30), nullable=False)
    ambulance_type = Column(String(60), nullable=False)
    base_location = Column(String(120), nullable=False)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    duty_status = Column(String(30), default="Available")


class SOSAlert(Base):
    __tablename__ = "sos_alerts"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    driver_id = Column(Integer, ForeignKey("ambulance_drivers.id"), nullable=True)
    patient_name = Column(String(120), nullable=False)
    patient_phone = Column(String(20), nullable=False)
    blood_group = Column(String(10), nullable=False)
    allergies = Column(JSON, default=list)
    chronic_conditions = Column(JSON, default=list)
    lat = Column(Float, nullable=False)
    lng = Column(Float, nullable=False)
    location_label = Column(String(160), nullable=False)
    status = Column(String(30), default="active")
    distance_km = Column(Float, default=2.4)
    eta_minutes = Column(Integer, default=7)
    created_at = Column(DateTime, default=datetime.utcnow)


class Medicine(Base):
    __tablename__ = "medicines"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    generic_name = Column(String(120), nullable=False)
    category = Column(String(60), nullable=False)
    manufacturer = Column(String(100), nullable=False)
    price_inr = Column(Float, nullable=False)
    mrp_inr = Column(Float, nullable=False)
    pack_size = Column(String(60), nullable=False)
    requires_rx = Column(Boolean, default=False)
    in_stock = Column(Boolean, default=True)


class PharmacyOrder(Base):
    __tablename__ = "pharmacy_orders"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False)
    prescription_id = Column(Integer, ForeignKey("prescriptions.id"), nullable=True)
    items = Column(JSON, default=list)
    total_inr = Column(Float, nullable=False)
    delivery_address = Column(String(255), nullable=False)
    status = Column(String(40), default="Confirmed")
    created_at = Column(DateTime, default=datetime.utcnow)


class BloodStock(Base):
    __tablename__ = "blood_stock"

    id = Column(Integer, primary_key=True, index=True)
    blood_group = Column(String(10), nullable=False, unique=True)
    units_available = Column(Integer, nullable=False)
    bank_name = Column(String(160), nullable=False)
    locality = Column(String(100), nullable=False)
    critical_threshold = Column(Integer, default=5)
    last_updated = Column(String(30), nullable=False)


class BloodRequest(Base):
    __tablename__ = "blood_requests"

    id = Column(Integer, primary_key=True, index=True)
    blood_group = Column(String(10), nullable=False)
    units_needed = Column(Integer, nullable=False)
    hospital_name = Column(String(160), nullable=False)
    requester_phone = Column(String(20), nullable=False)
    urgency = Column(String(30), default="Critical")
    status = Column(String(30), default="Broadcasted")
    created_at = Column(DateTime, default=datetime.utcnow)


class DonationCamp(Base):
    __tablename__ = "donation_camps"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(160), nullable=False)
    organizer = Column(String(140), nullable=False)
    venue = Column(String(180), nullable=False)
    date = Column(String(30), nullable=False)
    time_range = Column(String(50), nullable=False)
    registered_count = Column(Integer, default=0)
    is_registered = Column(Boolean, default=False)


class InsuranceScheme(Base):
    __tablename__ = "insurance_schemes"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(140), nullable=False)
    provider_type = Column(String(40), nullable=False)
    tag = Column(String(40), nullable=False)
    coverage_amount_inr = Column(String(60), nullable=False)
    description = Column(Text, nullable=False)
    eligibility = Column(String(200), nullable=False)
    benefits = Column(JSON, default=list)
    participating_hospitals = Column(JSON, default=list)


class SystemFlag(Base):
    __tablename__ = "system_flags"

    key = Column(String(80), primary_key=True)
    value = Column(String(255), nullable=False)
