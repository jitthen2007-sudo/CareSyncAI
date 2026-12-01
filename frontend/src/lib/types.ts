export type UserRole = "patient" | "doctor" | "driver";

export interface ActiveUserSession {
  id: number;
  name: string;
  role: UserRole;
  profile: Patient | Doctor | AmbulanceDriver;
}

export interface StoredAuthSession {
  user: ActiveUserSession;
  token: string;
}

export const AUTH_STORAGE_KEY = "caresync_active_session";

export type AppSection =
  | "dashboard"
  | "hospitals"
  | "doctors"
  | "pharmacy"
  | "blood-bank"
  | "insurance"
  | "ai-assistant";

export interface Hospital {
  id: number;
  name: string;
  hospital_type: "Government" | "Private";
  area: string;
  address: string;
  status: "Available" | "Unavailable";
  unavailable_reason: string;
  specialties: string[];
  accepted_schemes: string[];
  recommended_hospital_id?: number | null;
  recommended_hospital_name?: string | null;
  doctor_count: number;
}

export interface SlotItem {
  id: string;
  date: string;
  time: string;
  is_booked: boolean;
}

export interface Patient {
  id: number;
  name: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  abha_id: string;
  blood_group: string;
  allergies: string[];
  chronic_conditions: string[];
  emergency_contact_name: string;
  emergency_contact_phone: string;
  address: string;
  city: string;
  insurance_scheme: string;
  preferred_language?: string;
}

export interface Doctor {
  id: number;
  name: string;
  hospital_id?: number | null;
  specialty: string;
  qualifications: string;
  registration_number: string;
  hospital_name: string;
  locality: string;
  languages: string[];
  consultation_fee_inr: number;
  availability_status: "Online" | "In-Consultation" | "Offline";
  is_online?: boolean;
  rating: number;
  experience_years: number;
  accepted_schemes: string[];
  slots: SlotItem[];
}

export interface Appointment {
  id: number;
  patient_id: number;
  doctor_id: number;
  hospital_id?: number | null;
  hospital_name?: string;
  patient_name?: string;
  patient_age?: number;
  patient_gender?: string;
  patient_blood_group?: string;
  patient_abha_id?: string;
  patient_allergies?: string[];
  doctor_name?: string;
  doctor_specialty?: string;
  doctor_hospital?: string;
  slot_date: string;
  slot_time: string;
  status: "pending" | "accepted" | "Scheduled" | "In-Progress" | "Completed" | "Cancelled";
  consultation_type: string;
  preferred_language?: string;
  specialist_required?: string;
  specialist_type?: string;
  symptoms_summary: string;
  ai_pre_visit_brief: string;
  vitals: Record<string, string>;
  created_at: string;
}

export interface PrescriptionItem {
  medicine_name: string;
  dosage: string;
  frequency: string;
  duration: string;
  instructions: string;
}

export interface Prescription {
  id: number;
  appointment_id?: number | null;
  patient_id: number;
  doctor_id: number;
  doctor_name: string;
  doctor_reg_no: string;
  diagnosis: string;
  items: PrescriptionItem[];
  notes: string;
  issued_date: string;
}

export interface MedicalReport {
  id: number;
  patient_id: number;
  title: string;
  lab_name: string;
  report_date: string;
  report_type: string;
  raw_text: string;
  ai_summary?: AIReportExplanation | null;
}

export interface MedicationReminder {
  id: number;
  patient_id: number;
  title: string;
  dosage: string;
  schedule_time: string;
  period: string;
  taken_today: boolean;
  reminder_type: string;
  sms_preview: string;
}

export interface AmbulanceDriver {
  id: number;
  name: string;
  phone: string;
  vehicle_number: string;
  ambulance_type: string;
  base_location: string;
  lat: number;
  lng: number;
  duty_status: "Available" | "En Route" | "Busy";
}

export interface SOSAlert {
  id: number;
  patient_id: number;
  driver_id?: number | null;
  assigned_driver_id?: number | null;
  driver_name?: string | null;
  driver_vehicle?: string | null;
  driver_phone?: string | null;
  patient_name: string;
  patient_phone: string;
  blood_group: string;
  allergies: string[];
  chronic_conditions: string[];
  lat: number;
  lng: number;
  location_label: string;
  address?: string;
  status: "active" | "accepted" | "Active" | "Dispatched" | "Arrived" | "Resolved";
  distance_km: number;
  eta_minutes: number;
  created_at: string;
}

export interface Medicine {
  id: number;
  name: string;
  generic_name: string;
  category: string;
  manufacturer: string;
  price_inr: number;
  mrp_inr: number;
  pack_size: string;
  requires_rx: boolean;
  in_stock: boolean;
}

export interface PharmacyOrder {
  id: number;
  patient_id: number;
  prescription_id?: number | null;
  items: { medicine_id: number; name: string; qty: number; price_inr: number }[];
  total_inr: number;
  delivery_address: string;
  status: string;
  created_at: string;
}

export interface BloodStock {
  id: number;
  blood_group: string;
  units_available: number;
  bank_name: string;
  locality: string;
  critical_threshold: number;
  last_updated: string;
}

export interface BloodRequest {
  id: number;
  blood_group: string;
  units_needed: number;
  hospital_name: string;
  requester_phone: string;
  urgency: string;
  status: string;
  created_at: string;
}

export interface DonationCamp {
  id: number;
  title: string;
  organizer: string;
  venue: string;
  date: string;
  time_range: string;
  registered_count: number;
  is_registered: boolean;
}

export interface InsuranceScheme {
  id: number;
  name: string;
  provider_type: "Government" | "Private";
  tag: string;
  coverage_amount_inr: string;
  description: string;
  eligibility: string;
  benefits: string[];
  participating_hospitals: string[];
}

export interface AISymptomResponse {
  ai_provider: string;
  structured_summary: string;
  extracted_symptoms: string[];
  duration: string;
  urgency_level: string;
  recommended_specialty: string;
  care_advice: string;
  disclaimer: string;
  recommended_doctors: {
    id: number;
    name: string;
    specialty: string;
    hospital_name: string;
    consultation_fee_inr: number;
    availability_status: string;
    next_slot: SlotItem | null;
  }[];
}

export interface BiomarkerFlag {
  name: string;
  value: string;
  reference_range: string;
  status: "High" | "Low" | "Normal";
  status_label?: "Normal" | "Attention Needed";
  explanation: string;
}

export interface AIReportExplanation {
  ai_provider: string;
  overall_summary: string;
  biomarkers: BiomarkerFlag[];
  abnormal_count: number;
  recommended_next_steps: string[];
  disclaimer: string;
  extracted_preview?: string;
}

export type SahayakLanguage = "en-IN" | "kn-IN" | "ta-IN" | "hi-IN";

export interface VoiceVisualCard {
  type:
    | "doctor"
    | "booking_confirm"
    | "booking_confirmed"
    | "prescription_item"
    | "reminder_set"
    | "blood_stock"
    | "sos_active"
    | "lab_biomarker";
  [key: string]: unknown;
}

export interface VoiceAgentResponse {
  spoken_reply: string;
  language: SahayakLanguage;
  ai_provider: string;
  executed_tool: string | null;
  visual_cards: VoiceVisualCard[];
  pending_confirmation: Record<string, unknown> | null;
  english_clinical_summary: string | null;
  disclaimer: string;
}
