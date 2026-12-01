from datetime import datetime
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SlotItem(BaseModel):
    id: str
    date: str
    time: str
    is_booked: bool = False


class PatientOut(BaseModel):
    id: int
    name: str
    age: int
    gender: str
    phone: str
    email: str
    abha_id: str
    blood_group: str
    allergies: List[str]
    chronic_conditions: List[str]
    emergency_contact_name: str
    emergency_contact_phone: str
    address: str
    city: str
    insurance_scheme: str

    model_config = {"from_attributes": True}


class DoctorOut(BaseModel):
    id: int
    name: str
    specialty: str
    qualifications: str
    registration_number: str
    hospital_name: str
    locality: str
    languages: List[str]
    consultation_fee_inr: int
    availability_status: str
    rating: float
    experience_years: int
    accepted_schemes: List[str]
    slots: List[Dict[str, Any]]

    model_config = {"from_attributes": True}


class DoctorStatusUpdate(BaseModel):
    availability_status: str = Field(..., pattern="^(Online|In-Consultation|Offline)$")


class DoctorSlotCreate(BaseModel):
    date: str
    time: str


class AppointmentCreate(BaseModel):
    patient_id: int = 1
    doctor_id: int
    slot_id: Optional[str] = None
    slot_date: str
    slot_time: str
    consultation_type: str = "Video"
    symptoms_summary: str = ""


class AppointmentStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(Scheduled|In-Progress|Completed|Cancelled)$")


class AppointmentOut(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    patient_name: Optional[str] = None
    patient_age: Optional[int] = None
    patient_gender: Optional[str] = None
    patient_abha_id: Optional[str] = None
    patient_allergies: Optional[List[str]] = None
    doctor_name: Optional[str] = None
    doctor_specialty: Optional[str] = None
    doctor_hospital: Optional[str] = None
    slot_date: str
    slot_time: str
    status: str
    consultation_type: str
    symptoms_summary: str
    ai_pre_visit_brief: str
    vitals: Dict[str, Any]
    created_at: datetime

    model_config = {"from_attributes": True}


class PrescriptionItem(BaseModel):
    medicine_name: str
    dosage: str
    frequency: str
    duration: str
    instructions: str = "After food"


class PrescriptionCreate(BaseModel):
    appointment_id: Optional[int] = None
    patient_id: int = 1
    doctor_id: int
    diagnosis: str
    items: List[PrescriptionItem]
    notes: str = ""


class PrescriptionOut(BaseModel):
    id: int
    appointment_id: Optional[int]
    patient_id: int
    doctor_id: int
    doctor_name: str
    doctor_reg_no: str
    diagnosis: str
    items: List[Dict[str, Any]]
    notes: str
    issued_date: str

    model_config = {"from_attributes": True}


class MedicalReportOut(BaseModel):
    id: int
    patient_id: int
    title: str
    lab_name: str
    report_date: str
    report_type: str
    raw_text: str
    ai_summary: Optional[Dict[str, Any]] = None

    model_config = {"from_attributes": True}


class ReminderOut(BaseModel):
    id: int
    patient_id: int
    title: str
    dosage: str
    schedule_time: str
    period: str
    taken_today: bool
    reminder_type: str
    sms_preview: str

    model_config = {"from_attributes": True}


class AmbulanceDriverOut(BaseModel):
    id: int
    name: str
    phone: str
    vehicle_number: str
    ambulance_type: str
    base_location: str
    lat: float
    lng: float
    duty_status: str

    model_config = {"from_attributes": True}


class DriverStatusUpdate(BaseModel):
    duty_status: str = Field(..., pattern="^(Available|En Route|Busy)$")


class SOSCreate(BaseModel):
    patient_id: int = 1
    lat: float = 12.9784
    lng: float = 77.6408
    location_label: str = "100 Feet Road, Indiranagar, Bengaluru"


class SOSOut(BaseModel):
    id: int
    patient_id: int
    driver_id: Optional[int]
    patient_name: str
    patient_phone: str
    blood_group: str
    allergies: List[str]
    chronic_conditions: List[str]
    lat: float
    lng: float
    location_label: str
    status: str
    distance_km: float
    eta_minutes: int
    created_at: datetime

    model_config = {"from_attributes": True}


class SOSActionUpdate(BaseModel):
    driver_id: int = 1
    status: str = Field(..., pattern="^(Active|Dispatched|Arrived|Resolved)$")


class MedicineOut(BaseModel):
    id: int
    name: str
    generic_name: str
    category: str
    manufacturer: str
    price_inr: float
    mrp_inr: float
    pack_size: str
    requires_rx: bool
    in_stock: bool

    model_config = {"from_attributes": True}


class OrderItemIn(BaseModel):
    medicine_id: int
    name: str
    qty: int = Field(..., ge=1)
    price_inr: float


class PharmacyOrderCreate(BaseModel):
    patient_id: int = 1
    prescription_id: Optional[int] = None
    items: List[OrderItemIn]
    delivery_address: str


class PharmacyOrderOut(BaseModel):
    id: int
    patient_id: int
    prescription_id: Optional[int]
    items: List[Dict[str, Any]]
    total_inr: float
    delivery_address: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class BloodStockOut(BaseModel):
    id: int
    blood_group: str
    units_available: int
    bank_name: str
    locality: str
    critical_threshold: int
    last_updated: str

    model_config = {"from_attributes": True}


class BloodRequestCreate(BaseModel):
    blood_group: str
    units_needed: int = Field(..., ge=1, le=20)
    hospital_name: str
    requester_phone: str
    urgency: str = "Critical"


class BloodRequestOut(BaseModel):
    id: int
    blood_group: str
    units_needed: int
    hospital_name: str
    requester_phone: str
    urgency: str
    status: str
    created_at: datetime

    model_config = {"from_attributes": True}


class DonationCampOut(BaseModel):
    id: int
    title: str
    organizer: str
    venue: str
    date: str
    time_range: str
    registered_count: int
    is_registered: bool

    model_config = {"from_attributes": True}


class InsuranceSchemeOut(BaseModel):
    id: int
    name: str
    provider_type: str
    tag: str
    coverage_amount_inr: str
    description: str
    eligibility: str
    benefits: List[str]
    participating_hospitals: List[str]

    model_config = {"from_attributes": True}


class AISymptomRequest(BaseModel):
    text: str = Field(..., min_length=2)
    patient_id: int = 1


class AIReportRequest(BaseModel):
    report_text: str = Field(..., min_length=5)
    report_id: Optional[int] = None


class VoiceAgentRequest(BaseModel):
    message: str = Field(..., min_length=1)
    language: str = "en-IN"
    patient_id: int = 1
    confirm_pending: bool = False
    pending_action: Optional[Dict[str, Any]] = None
    gps_lat: float = 12.9784
    gps_lng: float = 77.6408
