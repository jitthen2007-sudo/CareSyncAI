from datetime import datetime
from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class SlotItem(BaseModel):
    id: str
    date: str
    time: str
    is_booked: bool = False


class HospitalOut(BaseModel):
    id: int
    name: str
    hospital_type: str
    area: str
    address: str
    status: str
    unavailable_reason: str
    specialties: List[str]
    accepted_schemes: List[str]
    recommended_hospital_id: Optional[int] = None
    recommended_hospital_name: Optional[str] = None
    doctor_count: int = 0

    model_config = {"from_attributes": True}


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
    preferred_language: str = "English"

    model_config = {"from_attributes": True}


class PatientCreate(BaseModel):
    id: Optional[int] = None
    name: str = Field(..., min_length=1)
    age: int = Field(..., ge=0, le=120)
    gender: str = "Male"
    phone: str = Field(..., min_length=5)
    email: str = "patient@caresync.in"
    abha_id: str = "91-0000-0000-0000"
    blood_group: str = "O+"
    allergies: List[str] = Field(default_factory=list)
    chronic_conditions: List[str] = Field(default_factory=list)
    emergency_contact_name: str = "Family Contact"
    emergency_contact_phone: str = "+91 98450 00000"
    address: str = "Bengaluru, Karnataka"
    city: str = "Bengaluru, Karnataka"
    insurance_scheme: str = "Ayushman Bharat (PM-JAY)"
    preferred_language: str = "English"


class DoctorOut(BaseModel):
    id: int
    name: str
    hospital_id: Optional[int] = None
    specialty: str
    qualifications: str
    registration_number: str
    hospital_name: str
    locality: str
    languages: List[str]
    consultation_fee_inr: int
    availability_status: str
    is_online: bool = True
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


class DoctorCreate(BaseModel):
    id: Optional[int] = None
    hospital_id: Optional[int] = None
    name: str = Field(..., min_length=1)
    specialty: str = "General Physician"
    qualifications: str = "MBBS, MD"
    registration_number: str = "KMC-90001"
    hospital_name: str = "Victoria Hospital (BMCRI)"
    locality: str = "Bengaluru"
    languages: List[str] = Field(default_factory=lambda: ["English", "Kannada"])
    consultation_fee_inr: int = Field(500, ge=0)
    availability_status: str = Field("Online", pattern="^(Online|In-Consultation|Offline)$")
    experience_years: int = Field(8, ge=0)
    accepted_schemes: List[str] = Field(default_factory=lambda: ["Ayushman Bharat (PM-JAY)", "ABHA Cashless"])
    slot_times: List[str] = Field(default_factory=lambda: ["10:30 AM", "02:30 PM", "05:00 PM"])


class AppointmentCreate(BaseModel):
    patient_id: int
    doctor_id: int
    hospital_id: Optional[int] = None
    slot_id: Optional[str] = None
    slot_date: str
    slot_time: str
    consultation_type: str = "Video"
    preferred_language: Optional[str] = None
    specialist_required: Optional[str] = None
    specialist_type: Optional[str] = None
    symptoms_summary: str = ""
    symptoms: Optional[str] = None


class AppointmentStatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(pending|accepted|Scheduled|In-Progress|Completed|Cancelled)$")


class AppointmentAcceptRequest(BaseModel):
    doctor_id: Optional[int] = None


class AppointmentOut(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    hospital_id: Optional[int] = None
    hospital_name: Optional[str] = None
    patient_name: Optional[str] = None
    patient_age: Optional[int] = None
    patient_gender: Optional[str] = None
    patient_blood_group: Optional[str] = None
    patient_abha_id: Optional[str] = None
    patient_allergies: Optional[List[str]] = None
    doctor_name: Optional[str] = None
    doctor_specialty: Optional[str] = None
    doctor_hospital: Optional[str] = None
    slot_date: str
    slot_time: str
    status: str
    consultation_type: str
    preferred_language: str = "English"
    specialist_required: str = ""
    specialist_type: Optional[str] = None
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
    patient_id: int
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
    hospital_id: Optional[int] = None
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


class AmbulanceCreate(BaseModel):
    id: Optional[int] = None
    hospital_id: Optional[int] = None
    name: str = Field(..., min_length=1)
    phone: str = Field(..., min_length=5)
    vehicle_number: str = Field(..., min_length=3)
    ambulance_type: str = "Advanced Life Support (ALS)"
    base_location: str = "RR Nagar / Kengeri, Bengaluru"
    lat: float = 12.9784
    lng: float = 77.6408
    duty_status: str = Field("Available", pattern="^(Available|En Route|Busy)$")


class AdminResetRequest(BaseModel):
    target: Literal["all", "patients", "doctors", "ambulances", "activity"] = "all"
    mode: Literal["empty", "default_seed"] = "empty"


class AuthSignupRequest(BaseModel):
    name: str = Field(..., min_length=1)
    password: str = Field(..., min_length=4)
    role: Literal["patient", "doctor", "driver", "ambulance"]
    # Patient
    age: Optional[int] = Field(None, ge=0, le=120)
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    phone: Optional[str] = None
    allergies: Optional[List[str]] = None
    chronic_conditions: Optional[List[str]] = None
    preferred_language: Optional[str] = None
    insurance_scheme: Optional[str] = None
    # Doctor
    hospital_id: Optional[int] = None
    specialty: Optional[str] = None
    registration_number: Optional[str] = None
    hospital_name: Optional[str] = None
    city: Optional[str] = None
    languages: Optional[List[str]] = None
    consultation_fee_inr: Optional[int] = Field(None, ge=0)
    accepted_schemes: Optional[List[str]] = None
    # Ambulance
    vehicle_number: Optional[str] = None
    ambulance_type: Optional[str] = None
    base_location: Optional[str] = None


class AuthLoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1)
    password: str = Field(..., min_length=4)
    role: Literal["patient", "doctor", "driver", "ambulance"]


class AuthEnterRoleRequest(BaseModel):
    name: str = Field(..., min_length=1)
    role: Literal["patient", "doctor", "driver", "ambulance"]
    hospital_id: Optional[int] = None
    age: Optional[int] = Field(None, ge=0, le=120)
    gender: Optional[str] = None
    blood_group: Optional[str] = None
    phone: Optional[str] = None
    allergies: Optional[List[str]] = None
    chronic_conditions: Optional[List[str]] = None
    preferred_language: Optional[str] = None
    insurance_scheme: Optional[str] = None
    specialty: Optional[str] = None
    registration_number: Optional[str] = None
    hospital_name: Optional[str] = None
    city: Optional[str] = None
    languages: Optional[List[str]] = None
    consultation_fee_inr: Optional[int] = Field(None, ge=0)
    accepted_schemes: Optional[List[str]] = None
    vehicle_number: Optional[str] = None
    ambulance_type: Optional[str] = None
    base_location: Optional[str] = None


class SOSCreate(BaseModel):
    patient_id: int
    patient_name: Optional[str] = None
    patient_phone: Optional[str] = None
    blood_group: Optional[str] = None
    allergies: Optional[List[str]] = None
    chronic_conditions: Optional[List[str]] = None
    lat: float = 12.9784
    lng: float = 77.6408
    location_label: Optional[str] = None
    address: Optional[str] = None
    status: Optional[str] = "active"


class SOSOut(BaseModel):
    id: int
    patient_id: int
    driver_id: Optional[int]
    assigned_driver_id: Optional[int] = None
    driver_name: Optional[str] = None
    driver_vehicle: Optional[str] = None
    driver_phone: Optional[str] = None
    patient_name: str
    patient_phone: str
    blood_group: str
    allergies: List[str]
    chronic_conditions: List[str]
    lat: float
    lng: float
    location_label: str
    address: Optional[str] = None
    status: str
    distance_km: float
    eta_minutes: int
    created_at: datetime

    model_config = {"from_attributes": True}


class SOSActionUpdate(BaseModel):
    driver_id: int
    status: str = Field(..., pattern="^(active|accepted|Active|Dispatched|Arrived|Resolved)$")


class SOSAcceptRequest(BaseModel):
    driver_id: int
    driver_name: Optional[str] = None
    vehicle_number: Optional[str] = None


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
    patient_id: int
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
    patient_id: Optional[int] = None


class AIReportRequest(BaseModel):
    report_text: str = Field(..., min_length=5)
    report_id: Optional[int] = None


class VoiceAgentRequest(BaseModel):
    message: str = Field(..., min_length=1)
    language: str = "en-IN"
    patient_id: int
    confirm_pending: bool = False
    pending_action: Optional[Dict[str, Any]] = None
    gps_lat: float = 12.9784
    gps_lng: float = 77.6408
