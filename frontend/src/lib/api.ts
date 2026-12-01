import type {
  AIReportExplanation,
  AISymptomResponse,
  ActiveUserSession,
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
  PrescriptionItem,
  SOSAlert,
  StoredAuthSession,
  VoiceAgentResponse,
} from "./types";

const API_BASE =
  typeof window !== "undefined"
    ? ""
    : (process.env.NEXT_PUBLIC_API_URL || "https://care-sync-ai-2p1a.vercel.app").replace(
        /\/+$/,
        ""
      );

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const res = await fetch(`${API_BASE}${cleanPath}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options?.headers || {}),
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.detail || `API Error ${res.status}`);
  }
  return res.json();
}

export const api = {
  getHospitals: (
    params?: { hospital_type?: string; available_only?: boolean; search?: string },
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params?.hospital_type) qs.set("hospital_type", params.hospital_type);
    if (params?.available_only) qs.set("available_only", "true");
    if (params?.search) qs.set("search", params.search);
    const s = qs.toString();
    return request<Hospital[]>(`/api/hospitals${s ? `?${s}` : ""}`, { signal });
  },
  getHospitalDoctors: (hospitalId: number, signal?: AbortSignal) =>
    request<Doctor[]>(`/api/hospitals/${hospitalId}/doctors`, { signal }),
  authSignup: (payload: {
    name: string;
    password: string;
    role: "patient" | "doctor" | "driver" | "ambulance";
    age?: number;
    gender?: string;
    blood_group?: string;
    phone?: string;
    allergies?: string[];
    chronic_conditions?: string[];
    preferred_language?: string;
    insurance_scheme?: string;
    hospital_id?: number;
    specialty?: string;
    registration_number?: string;
    languages?: string[];
    consultation_fee_inr?: number;
    accepted_schemes?: string[];
    vehicle_number?: string;
    ambulance_type?: string;
    base_location?: string;
  }) =>
    request<StoredAuthSession>("/api/auth/signup", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  authLogin: (payload: {
    identifier: string;
    password: string;
    role: "patient" | "doctor" | "driver" | "ambulance";
  }) =>
    request<StoredAuthSession>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  enterRole: (payload: {
    name: string;
    role: "patient" | "doctor" | "driver" | "ambulance";
    age?: number;
    gender?: string;
    blood_group?: string;
    phone?: string;
    allergies?: string[];
    chronic_conditions?: string[];
    preferred_language?: string;
    insurance_scheme?: string;
    specialty?: string;
    registration_number?: string;
    hospital_name?: string;
    city?: string;
    languages?: string[];
    consultation_fee_inr?: number;
    accepted_schemes?: string[];
    vehicle_number?: string;
    ambulance_type?: string;
    base_location?: string;
  }) =>
    request<ActiveUserSession & { is_new: boolean }>("/api/auth/enter-role", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getPatients: (signal?: AbortSignal) => request<Patient[]>("/api/patients", { signal }),
  getPatient: (id = 1, signal?: AbortSignal) => request<Patient>(`/api/patients/${id}`, { signal }),
  createPatient: (payload: {
    id?: number;
    name: string;
    age: number;
    gender: string;
    phone: string;
    blood_group: string;
    allergies: string[];
    chronic_conditions: string[];
    preferred_language: string;
    insurance_scheme: string;
    address?: string;
  }) =>
    request<Patient>("/api/patients", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createDoctor: (payload: {
    id?: number;
    hospital_id?: number;
    name: string;
    specialty: string;
    registration_number: string;
    languages: string[];
    consultation_fee_inr: number;
    hospital_name: string;
    accepted_schemes: string[];
    slot_times: string[];
  }) =>
    request<Doctor>("/api/doctors", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  createAmbulance: (payload: {
    id?: number;
    hospital_id?: number;
    name: string;
    phone: string;
    vehicle_number: string;
    ambulance_type: string;
    base_location: string;
    duty_status: "Available" | "En Route" | "Busy";
  }) =>
    request<AmbulanceDriver>("/api/ambulances", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  resetData: (target: "all" | "patients" | "doctors" | "ambulances" | "activity", mode: "empty" | "default_seed") =>
    request<{ status: string; target: string; mode: string }>("/api/admin/reset-data", {
      method: "POST",
      body: JSON.stringify({ target, mode }),
    }),
  getReminders: (patientId = 1, signal?: AbortSignal) =>
    request<MedicationReminder[]>(`/api/patients/${patientId}/reminders`, { signal }),
  toggleReminder: (reminderId: number) =>
    request<MedicationReminder>(`/api/reminders/${reminderId}/toggle`, { method: "PATCH" }),

  getPrescriptions: (patientId: number, signal?: AbortSignal) =>
    request<Prescription[]>(`/api/prescriptions?patient_id=${patientId}`, { signal }),
  getReports: (patientId = 1, signal?: AbortSignal) =>
    request<MedicalReport[]>(`/api/patients/${patientId}/reports`, { signal }),

  getDoctors: (params?: Record<string, string>, signal?: AbortSignal) => {
    const qs = params ? new URLSearchParams(params).toString() : "";
    return request<Doctor[]>(`/api/doctors${qs ? `?${qs}` : ""}`, { signal });
  },
  updateDoctorStatus: (doctorId: number, availability_status: Doctor["availability_status"]) =>
    request<Doctor>(`/api/doctors/${doctorId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ availability_status }),
    }),
  addDoctorSlot: (doctorId: number, date: string, time: string) =>
    request<Doctor>(`/api/doctors/${doctorId}/slots`, {
      method: "POST",
      body: JSON.stringify({ date, time }),
    }),

  getAppointments: (params?: { patient_id?: number; doctor_id?: number }, signal?: AbortSignal) => {
    const search = new URLSearchParams();
    if (params?.patient_id) search.set("patient_id", String(params.patient_id));
    if (params?.doctor_id) search.set("doctor_id", String(params.doctor_id));
    const qs = search.toString();
    return request<Appointment[]>(`/api/appointments${qs ? `?${qs}` : ""}`, { signal });
  },
  createAppointment: (payload: {
    patient_id: number;
    doctor_id: number;
    hospital_id?: number;
    slot_id?: string;
    slot_date: string;
    slot_time: string;
    consultation_type: string;
    preferred_language?: string;
    specialist_required?: string;
    symptoms_summary: string;
  }) =>
    request<Appointment>("/api/appointments", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  acceptAppointment: (appointmentId: number, doctorId?: number) =>
    request<Appointment>(`/api/appointments/${appointmentId}/accept`, {
      method: "POST",
      body: JSON.stringify(doctorId ? { doctor_id: doctorId } : {}),
    }),
  updateAppointmentStatus: (id: number, status: Appointment["status"]) =>
    request<Appointment>(`/api/appointments/${id}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),

  createPrescription: (payload: {
    appointment_id?: number | null;
    patient_id: number;
    doctor_id: number;
    diagnosis: string;
    items: PrescriptionItem[];
    notes: string;
  }) =>
    request<Prescription>("/api/prescriptions", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getDrivers: (signal?: AbortSignal) => request<AmbulanceDriver[]>("/api/ambulance/drivers", { signal }),
  updateDriverStatus: (driverId: number, duty_status: AmbulanceDriver["duty_status"]) =>
    request<AmbulanceDriver>(`/api/ambulance/drivers/${driverId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ duty_status }),
    }),

  getSOSAlerts: (signal?: AbortSignal) => request<SOSAlert[]>("/api/sos", { signal }),
  getActiveSOSAlerts: (driverId?: number, signal?: AbortSignal) =>
    request<SOSAlert[]>(
      driverId ? `/api/sos/active?driver_id=${driverId}` : "/api/sos/active",
      { signal }
    ),
  triggerSOS: (payload: {
    patient_id?: number;
    patient_name?: string;
    patient_phone?: string;
    blood_group?: string;
    allergies?: string[];
    chronic_conditions?: string[];
    lat: number;
    lng: number;
    location_label: string;
    address?: string;
    status?: string;
  }) =>
    request<SOSAlert>("/api/sos/trigger", {
      method: "POST",
      body: JSON.stringify({
        ...payload,
        address: payload.address || payload.location_label,
        status: payload.status || "active",
      }),
    }),
  acceptSOS: (sosId: number, payload: { driver_id?: number; driver_name?: string; vehicle_number?: string }) =>
    request<SOSAlert>(`/api/sos/${sosId}/accept`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSOSStatus: (sosId: number, payload: { driver_id: number; status: SOSAlert["status"] }) =>
    request<SOSAlert>(`/api/sos/${sosId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  getMedicines: (params?: { category?: string; search?: string }) => {
    const search = new URLSearchParams();
    if (params?.category) search.set("category", params.category);
    if (params?.search) search.set("search", params.search);
    const qs = search.toString();
    return request<Medicine[]>(`/api/pharmacy/medicines${qs ? `?${qs}` : ""}`);
  },
  getOrders: (patientId = 1) => request<PharmacyOrder[]>(`/api/pharmacy/orders?patient_id=${patientId}`),
  createOrder: (payload: {
    patient_id: number;
    prescription_id?: number | null;
    items: { medicine_id: number; name: string; qty: number; price_inr: number }[];
    delivery_address: string;
  }) =>
    request<PharmacyOrder>("/api/pharmacy/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getBloodStock: () => request<BloodStock[]>("/api/blood-bank/stock"),
  getBloodRequests: () => request<BloodRequest[]>("/api/blood-bank/requests"),
  createBloodRequest: (payload: {
    blood_group: string;
    units_needed: number;
    hospital_name: string;
    requester_phone: string;
    urgency: string;
  }) =>
    request<BloodRequest>("/api/blood-bank/requests", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getDonationCamps: () => request<DonationCamp[]>("/api/blood-bank/camps"),
  toggleCampRegistration: (campId: number) =>
    request<DonationCamp>(`/api/blood-bank/camps/${campId}/register`, { method: "POST" }),

  getInsuranceSchemes: (params?: { provider_type?: string; search?: string }) => {
    const search = new URLSearchParams();
    if (params?.provider_type) search.set("provider_type", params.provider_type);
    if (params?.search) search.set("search", params.search);
    const qs = search.toString();
    return request<InsuranceScheme[]>(`/api/insurance/schemes${qs ? `?${qs}` : ""}`);
  },

  analyzeSymptoms: (text: string, patient_id?: number) =>
    request<AISymptomResponse>("/api/ai/symptoms", {
      method: "POST",
      body: JSON.stringify({ text, patient_id }),
    }),
  explainReport: (report_text: string, report_id?: number) =>
    request<AIReportExplanation>("/api/explain-report", {
      method: "POST",
      body: JSON.stringify({ report_text, report_id }),
    }),
  voiceAgent: (payload: {
    message: string;
    language: string;
    patient_id?: number;
    confirm_pending?: boolean;
    pending_action?: Record<string, unknown> | null;
    gps_lat?: number;
    gps_lng?: number;
  }) =>
    request<VoiceAgentResponse>("/api/voice-agent", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  explainReportFile: async (file: File): Promise<AIReportExplanation> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch(`${API_BASE}/api/ai/explain-report-file`, {
      method: "POST",
      body: formData,
    });
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.detail || `Upload failed (${res.status})`);
    }
    return res.json();
  },
};
