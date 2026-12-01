"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  Database,
  Loader2,
  Plus,
  RefreshCw,
  Stethoscope,
  Trash2,
  User,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { AmbulanceDriver, Doctor, Hospital, Patient, UserRole } from "@/lib/types";

interface DataManagerModalProps {
  open: boolean;
  initialTab?: "reset" | "add";
  initialFormRole?: UserRole;
  hospitals?: Hospital[];
  onClose: () => void;
  onDataReset: () => Promise<void>;
  onPatientCreated: (patient: Patient) => Promise<void>;
  onDoctorCreated: (doctor: Doctor) => Promise<void>;
  onDriverCreated: (driver: AmbulanceDriver) => Promise<void>;
}

export function DataManagerModal({
  open,
  initialTab = "reset",
  initialFormRole = "patient",
  hospitals = [],
  onClose,
  onDataReset,
  onPatientCreated,
  onDoctorCreated,
  onDriverCreated,
}: DataManagerModalProps) {
  const [tab, setTab] = useState<"reset" | "add">(initialTab);
  const [formRole, setFormRole] = useState<UserRole>(initialFormRole);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setFormRole(initialFormRole);
      setConfirmWipeAll(false);
      setFeedback("");
      setError("");
    }
  }, [open, initialTab, initialFormRole]);
  const [confirmWipeAll, setConfirmWipeAll] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState("");

  // Patient form state
  const [pName, setPName] = useState("");
  const [pAge, setPAge] = useState(32);
  const [pGender, setPGender] = useState("Male");
  const [pBlood, setPBlood] = useState("O+");
  const [pAllergies, setPAllergies] = useState("");
  const [pChronic, setPChronic] = useState("");
  const [pLang, setPLang] = useState("English");
  const [pPhone, setPPhone] = useState("+91 98450 ");
  const [pScheme, setPScheme] = useState("Ayushman Bharat PM-JAY");

  // Doctor form state
  const [dName, setDName] = useState("");
  const [dHospitalId, setDHospitalId] = useState<number>(1);
  const [dSpec, setDSpec] = useState("General Physician");
  const [dNmc, setDNmc] = useState("NMC-88201");
  const [dLangs, setDLangs] = useState("English, Kannada, Hindi");
  const [dFee, setDFee] = useState(600);
  const [dHospital, setDHospital] = useState("Victoria Hospital (BMCRI)");
  const [dSchemes, setDSchemes] = useState("Ayushman Bharat PM-JAY, ABHA Cashless");
  const [dSlots, setDSlots] = useState("10:30 AM, 02:30 PM, 05:00 PM");

  // Ambulance form state
  const [aName, setAName] = useState("");
  const [aHospitalId, setAHospitalId] = useState<number>(1);
  const [aPhone, setAPhone] = useState("+91 98455 ");
  const [aVehicle, setAVehicle] = useState("KA-01-EM-");
  const [aType, setAType] = useState("ALS Cardiac ICU");
  const [aBase, setABase] = useState("Victoria Hospital (BMCRI)");
  const [aStatus, setAStatus] = useState<"Available" | "En Route" | "Busy">("Available");

  if (!open) return null;

  async function runReset(
    target: "all" | "patients" | "doctors" | "ambulances" | "activity",
    mode: "empty" | "default_seed",
    label: string
  ) {
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      await api.resetData(target, mode);
      await onDataReset();
      setConfirmWipeAll(false);
      setFeedback(label);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Reset failed");
    } finally {
      setBusy(false);
    }
  }

  async function submitPatient(e: React.FormEvent) {
    e.preventDefault();
    if (!pName.trim()) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const created = await api.createPatient({
        name: pName.trim(),
        age: Number(pAge) || 30,
        gender: pGender,
        phone: pPhone.trim(),
        blood_group: pBlood,
        allergies: pAllergies.split(",").map((s) => s.trim()).filter(Boolean),
        chronic_conditions: pChronic.split(",").map((s) => s.trim()).filter(Boolean),
        preferred_language: pLang,
        insurance_scheme: pScheme,
      });
      await onPatientCreated(created);
      setFeedback(`Added "${created.name}" and set as the active Patient!`);
      setPName("");
      setPAllergies("");
      setPChronic("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save patient");
    } finally {
      setBusy(false);
    }
  }

  async function submitDoctor(e: React.FormEvent) {
    e.preventDefault();
    if (!dName.trim()) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const selectedHosp = hospitals.find((h) => h.id === dHospitalId);
      const created = await api.createDoctor({
        hospital_id: dHospitalId || undefined,
        name: dName.trim(),
        specialty: dSpec,
        registration_number: dNmc.trim(),
        languages: dLangs.split(",").map((s) => s.trim()).filter(Boolean),
        consultation_fee_inr: Number(dFee) || 500,
        hospital_name: selectedHosp?.name || dHospital.trim(),
        accepted_schemes: dSchemes.split(",").map((s) => s.trim()).filter(Boolean),
        slot_times: dSlots.split(",").map((s) => s.trim()).filter(Boolean),
      });
      await onDoctorCreated(created);
      setFeedback(`Added "${created.name}" and set as the active Doctor!`);
      setDName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save doctor");
    } finally {
      setBusy(false);
    }
  }

  async function submitAmbulance(e: React.FormEvent) {
    e.preventDefault();
    if (!aName.trim()) return;
    setBusy(true);
    setError("");
    setFeedback("");
    try {
      const selectedHosp = hospitals.find((h) => h.id === aHospitalId);
      const created = await api.createAmbulance({
        hospital_id: aHospitalId || undefined,
        name: aName.trim(),
        phone: aPhone.trim(),
        vehicle_number: aVehicle.trim(),
        ambulance_type: aType,
        base_location: selectedHosp?.name || aBase.trim(),
        duty_status: aStatus,
      });
      await onDriverCreated(created);
      setFeedback(`Added "${created.name} (${created.vehicle_number})" and set as active Ambulance!`);
      setAName("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save ambulance");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 backdrop-blur-sm p-4">
      <div className="w-full max-w-3xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0D9488]">
              <Database className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">Manage & Reset CareSync Data</h2>
              <p className="text-xs text-[#334155]">
                Wipe sample data for a clean slate, restore demo defaults, or enter your own profiles.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200 text-[#334155]"
            aria-label="Close Data Manager"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="px-6 pt-3 pb-2 border-b border-[#E2E8F0] flex gap-2 bg-white">
          <button
            type="button"
            onClick={() => setTab("reset")}
            className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-bold transition-colors ${
              tab === "reset"
                ? "bg-[#0F172A] text-white"
                : "bg-[#F8FAFC] text-[#334155] border border-[#E2E8F0]"
            }`}
          >
            Reset Controls
          </button>
          <button
            type="button"
            onClick={() => setTab("add")}
            className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-bold transition-colors ${
              tab === "add"
                ? "bg-[#0D9488] text-white"
                : "bg-[#F8FAFC] text-[#334155] border border-[#E2E8F0]"
            }`}
          >
            + Add Custom Profiles
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {feedback && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900 flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
              <span>{feedback}</span>
            </div>
          )}
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-[#DC2626] flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === "reset" ? (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#334155] mb-3">
                  Individual Role Wipe (Blank Slate per Role)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReset("patients", "empty", "Cleared all Patient profiles and linked records.")}
                    className="flex items-center justify-between p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#DC2626] text-left transition-colors"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">Clear All Patients</div>
                      <div className="text-xs text-[#334155]">Wipes sample patients & vault items</div>
                    </div>
                    <Trash2 className="w-4 h-4 text-[#DC2626]" />
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReset("doctors", "empty", "Cleared all Doctor profiles and booked appointments.")}
                    className="flex items-center justify-between p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#DC2626] text-left transition-colors"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">Clear All Doctors</div>
                      <div className="text-xs text-[#334155]">Wipes directory so you can add yours</div>
                    </div>
                    <Trash2 className="w-4 h-4 text-[#DC2626]" />
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReset("ambulances", "empty", "Cleared all Ambulance drivers & SOS alerts.")}
                    className="flex items-center justify-between p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#DC2626] text-left transition-colors"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">Clear All Ambulances</div>
                      <div className="text-xs text-[#334155]">Wipes fleet units & active dispatches</div>
                    </div>
                    <Trash2 className="w-4 h-4 text-[#DC2626]" />
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReset("activity", "empty", "Cleared appointments, prescriptions, reminders & SOS logs.")}
                    className="flex items-center justify-between p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#DC2626] text-left transition-colors"
                  >
                    <div>
                      <div className="text-sm font-bold text-[#0F172A]">Clear Appointments & SOS Logs</div>
                      <div className="text-xs text-[#334155]">Keeps profiles, resets demo activity</div>
                    </div>
                    <Trash2 className="w-4 h-4 text-[#DC2626]" />
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] space-y-3">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#334155]">
                  Master Reset Actions
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {!confirmWipeAll ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmWipeAll(true)}
                      className="py-3.5 px-4 rounded-xl border-2 border-[#DC2626] bg-white hover:bg-red-50 text-[#DC2626] font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Wipe All Data (Start Fresh)</span>
                    </button>
                  ) : (
                    <div className="p-3 rounded-xl border-2 border-[#DC2626] bg-red-50 space-y-2">
                      <p className="text-xs font-bold text-[#DC2626]">
                        Confirm: Delete all sample patients, doctors, ambulances & activity?
                      </p>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runReset("all", "empty", "All data wiped! Switch to '+ Add Custom Profiles' to enter your own.")}
                          className="flex-1 py-2 rounded-lg bg-[#DC2626] text-white text-xs font-bold"
                        >
                          {busy ? "Wiping..." : "Yes, Wipe Clean"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmWipeAll(false)}
                          className="px-3 py-2 rounded-lg bg-white border border-[#CBD5E1] text-xs font-bold text-[#0F172A]"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => runReset("all", "default_seed", "Reset Bengaluru Hospitals directory and cleared all user accounts!")}
                    className="py-3.5 px-4 rounded-xl border-2 border-[#0D9488] bg-white hover:bg-teal-50 text-[#0D9488] font-bold text-sm flex items-center justify-center gap-2"
                  >
                    {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                    <span>Reset Hospitals & Clear Accounts</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {/* Role Form Selector */}
              <div className="grid grid-cols-3 gap-2 bg-[#F8FAFC] p-1.5 rounded-xl border border-[#E2E8F0]">
                {[
                  { id: "patient" as const, label: "+ Add My Patient", icon: <User className="w-4 h-4" /> },
                  { id: "doctor" as const, label: "+ Add My Doctor", icon: <Stethoscope className="w-4 h-4" /> },
                  { id: "driver" as const, label: "+ Add My Ambulance", icon: <Ambulance className="w-4 h-4" /> },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setFormRole(r.id)}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg text-xs sm:text-sm font-bold transition-all ${
                      formRole === r.id
                        ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                        : "text-[#334155]"
                    }`}
                  >
                    {r.icon}
                    <span>{r.label}</span>
                  </button>
                ))}
              </div>

              {formRole === "patient" && (
                <form onSubmit={submitPatient} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      value={pName}
                      onChange={(e) => setPName(e.target.value)}
                      placeholder="e.g. Suresh Kulkarni"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Age</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={pAge}
                      onChange={(e) => setPAge(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Gender</label>
                    <select
                      value={pGender}
                      onChange={(e) => setPGender(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    >
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Blood Group</label>
                    <select
                      value={pBlood}
                      onChange={(e) => setPBlood(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-bold text-[#DC2626]"
                    >
                      {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => (
                        <option key={bg}>{bg}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Phone (+91)</label>
                    <input
                      type="text"
                      required
                      value={pPhone}
                      onChange={(e) => setPPhone(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Preferred Language</label>
                    <select
                      value={pLang}
                      onChange={(e) => setPLang(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    >
                      <option>English</option>
                      <option>Kannada</option>
                      <option>Tamil</option>
                      <option>Hindi</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Insurance / Govt Scheme</label>
                    <select
                      value={pScheme}
                      onChange={(e) => setPScheme(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    >
                      <option>Ayushman Bharat PM-JAY</option>
                      <option>ABHA Digital ID</option>
                      <option>Karnataka Yashasvini</option>
                      <option>Star Health Medi Classic</option>
                      <option>HDFC ERGO Optima Secure</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Allergies (comma-separated)</label>
                    <input
                      type="text"
                      value={pAllergies}
                      onChange={(e) => setPAllergies(e.target.value)}
                      placeholder="e.g. Penicillin, Peanuts"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Chronic Conditions</label>
                    <input
                      type="text"
                      value={pChronic}
                      onChange={(e) => setPChronic(e.target.value)}
                      placeholder="e.g. Diabetes, BP"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Save Patient & Set Active</span>
                    </button>
                  </div>
                </form>
              )}

              {formRole === "doctor" && (
                <form onSubmit={submitDoctor} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Doctor Name *</label>
                    <input
                      type="text"
                      required
                      value={dName}
                      onChange={(e) => setDName(e.target.value)}
                      placeholder="e.g. Dr. Rajeshwari Deshpande"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Specialty</label>
                    <select
                      value={dSpec}
                      onChange={(e) => setDSpec(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    >
                      <option>General Physician</option>
                      <option>Cardiologist</option>
                      <option>Endocrinologist</option>
                      <option>Pulmonologist</option>
                      <option>Dermatologist</option>
                      <option>Pediatrician</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">NMC / KMC Registration ID</label>
                    <input
                      type="text"
                      required
                      value={dNmc}
                      onChange={(e) => setDNmc(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Consultation Fee (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={dFee}
                      onChange={(e) => setDFee(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1">Affiliated Hospital</label>
                    {hospitals.length > 0 ? (
                      <select
                        value={dHospitalId}
                        onChange={(e) => {
                          const id = Number(e.target.value);
                          setDHospitalId(id);
                          const found = hospitals.find((h) => h.id === id);
                          if (found) setDHospital(found.name);
                        }}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                      >
                        {hospitals.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.hospital_type})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={dHospital}
                        onChange={(e) => setDHospital(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Languages Spoken</label>
                    <input
                      type="text"
                      value={dLangs}
                      onChange={(e) => setDLangs(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Accepted Insurance / Schemes</label>
                    <input
                      type="text"
                      value={dSchemes}
                      onChange={(e) => setDSchemes(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1">Available Time Slots (comma-separated)</label>
                    <input
                      type="text"
                      value={dSlots}
                      onChange={(e) => setDSlots(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-[#0284C7] hover:bg-sky-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Save Doctor & Set Active</span>
                    </button>
                  </div>
                </form>
              )}

              {formRole === "driver" && (
                <form onSubmit={submitAmbulance} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Driver Name *</label>
                    <input
                      type="text"
                      required
                      value={aName}
                      onChange={(e) => setAName(e.target.value)}
                      placeholder="e.g. Mahesh Babu"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Phone (+91)</label>
                    <input
                      type="text"
                      required
                      value={aPhone}
                      onChange={(e) => setAPhone(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Vehicle Number *</label>
                    <input
                      type="text"
                      required
                      value={aVehicle}
                      onChange={(e) => setAVehicle(e.target.value)}
                      placeholder="KA-01-EM-5021"
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Ambulance Type</label>
                    <select
                      value={aType}
                      onChange={(e) => setAType(e.target.value)}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    >
                      <option>ALS Cardiac ICU</option>
                      <option>BLS Trauma Unit</option>
                      <option>Neonatal Transport</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Base Hospital / Area</label>
                    {hospitals.length > 0 ? (
                      <select
                        value={aHospitalId}
                        onChange={(e) => {
                          const id = Number(e.target.value);
                          setAHospitalId(id);
                          const found = hospitals.find((h) => h.id === id);
                          if (found) setABase(found.name);
                        }}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                      >
                        {hospitals.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} ({h.area})
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        required
                        value={aBase}
                        onChange={(e) => setABase(e.target.value)}
                        className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                      />
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Duty Status</label>
                    <select
                      value={aStatus}
                      onChange={(e) => setAStatus(e.target.value as "Available" | "En Route" | "Busy")}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm"
                    >
                      <option value="Available">Available</option>
                      <option value="En Route">En Route</option>
                      <option value="Busy">Busy</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-3 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Save Ambulance & Set Active</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
