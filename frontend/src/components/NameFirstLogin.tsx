"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Ambulance,
  ArrowRight,
  Check,
  Database,
  Heart,
  Loader2,
  Siren,
  Stethoscope,
  User,
} from "lucide-react";
import { api } from "@/lib/api";
import { ActiveUserSession, AUTH_STORAGE_KEY, UserRole } from "@/lib/types";
import { CareSyncLogo } from "./CareSyncLogo";

interface NameFirstLoginProps {
  onSuccess: (session: ActiveUserSession) => void;
  onOpenDataManager?: () => void;
}

const ALLERGY_CHIPS = ["None", "Penicillin", "Sulfa Drugs", "Diabetes", "Hypertension", "Asthma"];
const LANG_OPTIONS = ["English", "Kannada", "Tamil", "Hindi"];
const SCHEME_OPTIONS = [
  "Ayushman Bharat (PM-JAY)",
  "Star Health",
  "HDFC ERGO",
  "ICICI Lombard",
  "ABHA Cashless",
];

export function NameFirstLogin({ onSuccess, onOpenDataManager }: NameFirstLoginProps) {
  // Step 1: Name First + Role
  const [name, setName] = useState("");
  const [role, setRole] = useState<UserRole>("patient");

  // Patient Role-Specific Fields
  const [age, setAge] = useState("28");
  const [gender, setGender] = useState("Male");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [patientPhone, setPatientPhone] = useState("+91 ");
  const [allergiesText, setAllergiesText] = useState("None");
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [patientScheme, setPatientScheme] = useState("Ayushman Bharat (PM-JAY)");

  // Doctor Role-Specific Fields
  const [specialty, setSpecialty] = useState("General Physician");
  const [registrationNumber, setRegistrationNumber] = useState("KMC-2026-8841");
  const [hospitalName, setHospitalName] = useState("CareSync Clinic");
  const [city, setCity] = useState("Bengaluru");
  const [doctorLanguages, setDoctorLanguages] = useState<string[]>(["English", "Kannada"]);
  const [feeInr, setFeeInr] = useState("300");
  const [acceptedSchemes, setAcceptedSchemes] = useState<string[]>([
    "Ayushman Bharat (PM-JAY)",
    "Star Health",
  ]);

  // Ambulance Driver Role-Specific Fields
  const [driverPhone, setDriverPhone] = useState("+91 ");
  const [vehicleNumber, setVehicleNumber] = useState("KA-01-AB-1234");
  const [ambulanceType, setAmbulanceType] = useState("Advanced Life Support (ALS)");
  const [baseLocation, setBaseLocation] = useState("RR Nagar / Kengeri, Bengaluru");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function toggleMulti(list: string[], value: string, setter: (v: string[]) => void) {
    if (list.includes(value)) {
      if (list.length > 1) setter(list.filter((x) => x !== value));
    } else {
      setter([...list, value]);
    }
  }

  function handleToggleAllergyChip(chip: string) {
    if (chip === "None") {
      setAllergiesText("None");
      return;
    }
    const current = allergiesText
      .split(",")
      .map((s) => s.trim())
      .filter((s) => s && s !== "None");
    if (current.includes(chip)) {
      const next = current.filter((c) => c !== chip);
      setAllergiesText(next.length ? next.join(", ") : "None");
    } else {
      setAllergiesText([...current, chip].join(", "));
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter your full name to continue.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      let payload: Parameters<typeof api.enterRole>[0];
      if (role === "patient") {
        const parsedTokens = allergiesText
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s && s.toLowerCase() !== "none");
        const chronicKnown = ["Diabetes", "Hypertension", "Asthma"];
        const chronic = parsedTokens.filter((t) => chronicKnown.includes(t));
        const allergies = parsedTokens.filter((t) => !chronicKnown.includes(t));

        payload = {
          name: trimmedName,
          role: "patient",
          age: Number(age) || 28,
          gender,
          blood_group: bloodGroup,
          phone: patientPhone.trim() || "+91 98450 00000",
          allergies,
          chronic_conditions: chronic,
          preferred_language: preferredLanguage,
          insurance_scheme: patientScheme,
        };
      } else if (role === "doctor") {
        payload = {
          name: trimmedName,
          role: "doctor",
          specialty,
          registration_number: registrationNumber.trim() || "KMC-2026-8841",
          hospital_name: hospitalName.trim() || "CareSync Clinic",
          city: city.trim() || "Bengaluru",
          languages: doctorLanguages,
          consultation_fee_inr: Number(feeInr) || 300,
          accepted_schemes: acceptedSchemes,
        };
      } else {
        payload = {
          name: trimmedName,
          role: "driver",
          phone: driverPhone.trim() || "+91 98455 00000",
          vehicle_number: vehicleNumber.trim() || "KA-01-AB-1234",
          ambulance_type: ambulanceType,
          base_location: baseLocation.trim() || "Bengaluru",
        };
      }

      const res = await api.enterRole(payload);
      const session: ActiveUserSession = {
        id: res.id,
        name: res.name,
        role: res.role,
        profile: res.profile,
      };
      if (typeof window !== "undefined") {
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      }
      onSuccess(session);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to join CareSync network. Please ensure backend is running."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center py-8 px-4 sm:px-6">
      {onOpenDataManager && (
        <div className="max-w-2xl w-full mx-auto mb-3 flex justify-end">
          <button
            type="button"
            onClick={onOpenDataManager}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-slate-50 border border-[#E2E8F0] text-xs font-bold text-[#334155]"
          >
            <Database className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>Manage / Reset Data</span>
          </button>
        </div>
      )}

      <div className="max-w-2xl w-full mx-auto bg-white rounded-3xl border border-[#E2E8F0] shadow-lg p-6 sm:p-10 space-y-7">
        {/* Top Branding Header */}
        <div className="text-center space-y-3">
          <div className="inline-flex justify-center">
            <CareSyncLogo />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              Join CareSync Live Network
            </h1>
            <p className="text-sm sm:text-base text-[#334155] mt-1">
              Enter your details to join the live CareSync network.
            </p>
          </div>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-[#DC2626] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* STEP 1: Name First + Role Selector */}
          <div className="space-y-5">
            <div>
              <label
                htmlFor="caresync-fullname"
                className="block text-sm font-bold text-[#0F172A] mb-1.5"
              >
                Full Name *
              </label>
              <input
                id="caresync-fullname"
                type="text"
                autoFocus
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full px-4 py-3.5 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-base sm:text-lg font-semibold text-[#0F172A] placeholder:text-slate-400 focus:outline-none focus:border-[#0D9488] transition-colors"
              />
            </div>

            <div>
              <span className="block text-sm font-bold text-[#0F172A] mb-2.5">
                Select Your Role *
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  {
                    id: "patient" as const,
                    title: "Patient",
                    desc: "Consultations, Sahayak & SOS",
                    icon: (
                      <div className="flex items-center gap-1">
                        <User className="w-5 h-5" />
                        <Heart className="w-4 h-4" />
                      </div>
                    ),
                    activeClasses: "border-[#0D9488] bg-teal-50/70 text-[#0D9488] ring-2 ring-teal-500/20",
                  },
                  {
                    id: "doctor" as const,
                    title: "Doctor",
                    desc: "Queue, Video & E-Rx",
                    icon: <Stethoscope className="w-6 h-6" />,
                    activeClasses: "border-[#0284C7] bg-sky-50/70 text-[#0284C7] ring-2 ring-sky-500/20",
                  },
                  {
                    id: "driver" as const,
                    title: "Ambulance Driver",
                    desc: "Live SOS Dispatch",
                    icon: (
                      <div className="flex items-center gap-1">
                        <Ambulance className="w-5 h-5" />
                        <Siren className="w-4 h-4" />
                      </div>
                    ),
                    activeClasses: "border-[#DC2626] bg-red-50/70 text-[#DC2626] ring-2 ring-red-500/20",
                  },
                ].map((card) => {
                  const selected = role === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setRole(card.id)}
                      className={`p-4 rounded-2xl border-2 text-left transition-all flex sm:flex-col items-center sm:items-start gap-3 sm:gap-2 ${
                        selected
                          ? card.activeClasses
                          : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-slate-300 text-[#0F172A]"
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                          selected ? "bg-white shadow-sm" : "bg-white border border-[#E2E8F0] text-[#334155]"
                        }`}
                      >
                        {card.icon}
                      </div>
                      <div>
                        <div className="text-base font-extrabold text-[#0F172A]">{card.title}</div>
                        <div className="text-xs text-[#334155]">{card.desc}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* STEP 2: Dynamic Role-Specific Fields */}
          <div className="pt-5 border-t border-[#E2E8F0] space-y-4">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[#334155]">
              {role === "patient"
                ? "Patient Health & Language Details"
                : role === "doctor"
                ? "Doctor Clinical & Registration Details"
                : "Ambulance Unit & Dispatch Details"}
            </div>

            {role === "patient" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Age</label>
                    <input
                      type="number"
                      min={0}
                      max={120}
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Gender</label>
                    <select
                      value={gender}
                      onChange={(e) => setGender(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                    >
                      <option>Male</option>
                      <option>Female</option>
                      <option>Other</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Blood Group (Used for Emergency SOS)
                  </label>
                  <select
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-extrabold text-[#DC2626]"
                  >
                    {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Phone Number (+91)
                  </label>
                  <input
                    type="text"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="+91 98450 12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Preferred Language (Sahayak Voice)
                  </label>
                  <select
                    value={preferredLanguage}
                    onChange={(e) => setPreferredLanguage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                  >
                    {LANG_OPTIONS.map((l) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Allergies / Chronic Conditions (Optional)
                  </label>
                  <input
                    type="text"
                    value={allergiesText}
                    onChange={(e) => setAllergiesText(e.target.value)}
                    placeholder="e.g. None, Penicillin, Diabetes"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium mb-2"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {ALLERGY_CHIPS.map((chip) => {
                      const active = allergiesText
                        .split(",")
                        .map((s) => s.trim())
                        .includes(chip);
                      return (
                        <button
                          key={chip}
                          type="button"
                          onClick={() => handleToggleAllergyChip(chip)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                            active
                              ? "bg-teal-50 text-[#0D9488] border-[#0D9488]"
                              : "bg-white text-[#334155] border-[#E2E8F0]"
                          }`}
                        >
                          {chip}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Insurance / Govt Scheme (Optional)
                  </label>
                  <select
                    value={patientScheme}
                    onChange={(e) => setPatientScheme(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                  >
                    <option value="None">None</option>
                    <option value="Ayushman Bharat (PM-JAY)">Ayushman Bharat (PM-JAY)</option>
                    <option value="Star Health">Star Health</option>
                    <option value="HDFC ERGO">HDFC ERGO</option>
                    <option value="ICICI Lombard">ICICI Lombard</option>
                  </select>
                </div>
              </div>
            )}

            {role === "doctor" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Medical Specialty
                  </label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                  >
                    <option>General Physician</option>
                    <option>Cardiologist</option>
                    <option>Neurologist</option>
                    <option>Dermatologist</option>
                    <option>Pediatrician</option>
                    <option>Orthopedic</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    NMC / State Medical Registration ID
                  </label>
                  <input
                    type="text"
                    value={registrationNumber}
                    onChange={(e) => setRegistrationNumber(e.target.value)}
                    placeholder="KMC-2026-8841"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Hospital / Clinic Name
                  </label>
                  <input
                    type="text"
                    value={hospitalName}
                    onChange={(e) => setHospitalName(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Fee (₹)</label>
                    <input
                      type="number"
                      min={0}
                      value={feeInr}
                      onChange={(e) => setFeeInr(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <span className="block text-xs font-bold text-[#334155] mb-1.5">
                    Languages Spoken
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {LANG_OPTIONS.map((lang) => {
                      const active = doctorLanguages.includes(lang);
                      return (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => toggleMulti(doctorLanguages, lang, setDoctorLanguages)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                            active
                              ? "bg-[#0284C7] text-white border-[#0284C7]"
                              : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]"
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{lang}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <span className="block text-xs font-bold text-[#334155] mb-1.5">
                    Accepted Insurance / Schemes
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {SCHEME_OPTIONS.map((sc) => {
                      const active = acceptedSchemes.includes(sc);
                      return (
                        <button
                          key={sc}
                          type="button"
                          onClick={() => toggleMulti(acceptedSchemes, sc, setAcceptedSchemes)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold border ${
                            active
                              ? "bg-teal-50 text-[#0D9488] border-[#0D9488]"
                              : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]"
                          }`}
                        >
                          {active && <Check className="w-3.5 h-3.5" />}
                          <span>{sc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {role === "driver" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Phone Number (+91)
                  </label>
                  <input
                    type="text"
                    value={driverPhone}
                    onChange={(e) => setDriverPhone(e.target.value)}
                    placeholder="+91 98455 12345"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Ambulance Vehicle Number
                  </label>
                  <input
                    type="text"
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value)}
                    placeholder="KA-01-AB-1234"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-bold tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Ambulance Type
                  </label>
                  <select
                    value={ambulanceType}
                    onChange={(e) => setAmbulanceType(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                  >
                    <option value="Basic Life Support (BLS)">Basic Life Support (BLS)</option>
                    <option value="Advanced Life Support (ALS)">Advanced Life Support (ALS)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Hospital / Base Station Area
                  </label>
                  <input
                    type="text"
                    value={baseLocation}
                    onChange={(e) => setBaseLocation(e.target.value)}
                    placeholder="RR Nagar / Kengeri, Bengaluru"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={`w-full py-4 px-6 rounded-2xl text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm transition-colors ${
              role === "doctor"
                ? "bg-[#0284C7] hover:bg-sky-700"
                : role === "driver"
                ? "bg-[#DC2626] hover:bg-red-700"
                : "bg-[#0D9488] hover:bg-[#0F766E]"
            }`}
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                <span>Joining CareSync Network...</span>
              </>
            ) : (
              <>
                <span>Continue to Dashboard</span>
                <ArrowRight className="w-5 h-5" />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
