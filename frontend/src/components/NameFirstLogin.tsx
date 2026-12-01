"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  Ambulance,
  ArrowRight,
  Building2,
  Check,
  Database,
  Heart,
  Loader2,
  Lock,
  LogIn,
  Siren,
  Stethoscope,
  User,
  UserPlus,
} from "lucide-react";
import { api } from "@/lib/api";
import { AUTH_STORAGE_KEY, Hospital, StoredAuthSession, UserRole } from "@/lib/types";
import { CareSyncLogo } from "./CareSyncLogo";

interface NameFirstLoginProps {
  onSuccess: (session: StoredAuthSession) => void;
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
  const [authTab, setAuthTab] = useState<"signup" | "login">("signup");
  const [hospitals, setHospitals] = useState<Hospital[]>([]);

  // Shared Step 1 fields
  const [name, setName] = useState("");
  const [loginIdentifier, setLoginIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<UserRole>("patient");

  // Patient fields
  const [age, setAge] = useState("28");
  const [gender, setGender] = useState("Male");
  const [bloodGroup, setBloodGroup] = useState("O+");
  const [patientPhone, setPatientPhone] = useState("+91 ");
  const [allergiesText, setAllergiesText] = useState("None");
  const [preferredLanguage, setPreferredLanguage] = useState("English");
  const [patientScheme, setPatientScheme] = useState("Ayushman Bharat (PM-JAY)");

  // Doctor fields
  const [doctorHospitalId, setDoctorHospitalId] = useState<number>(1);
  const [specialty, setSpecialty] = useState("General Physician");
  const [registrationNumber, setRegistrationNumber] = useState("KMC-2026-8841");
  const [doctorLanguages, setDoctorLanguages] = useState<string[]>(["English", "Kannada"]);
  const [feeInr, setFeeInr] = useState("400");
  const [acceptedSchemes, setAcceptedSchemes] = useState<string[]>([
    "Ayushman Bharat (PM-JAY)",
    "Star Health",
  ]);

  // Ambulance Driver fields
  const [driverHospitalId, setDriverHospitalId] = useState<number>(5);
  const [driverPhone, setDriverPhone] = useState("+91 ");
  const [vehicleNumber, setVehicleNumber] = useState("KA-01-AB-1234");
  const [ambulanceType, setAmbulanceType] = useState("Advanced Life Support (ALS)");
  const [baseLocation, setBaseLocation] = useState("Rajarajeshwari Nagar, Bengaluru");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getHospitals()
      .then((list) => {
        setHospitals(list);
        const firstAvail = list.find((h) => h.status === "Available") || list[0];
        if (firstAvail) {
          setDoctorHospitalId(firstAvail.id);
          setDriverHospitalId(firstAvail.id);
          setBaseLocation(`${firstAvail.name} (${firstAvail.area})`);
        }
      })
      .catch(() => {
        // Handled cleanly on submit if backend offline
      });
  }, []);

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

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Please enter your full name.");
      return;
    }
    if (password.trim().length < 4) {
      setError("Please enter a Password or 4-Digit PIN (minimum 4 characters).");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      let payload: Parameters<typeof api.authSignup>[0];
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
          password: password.trim(),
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
          password: password.trim(),
          role: "doctor",
          hospital_id: doctorHospitalId,
          specialty,
          registration_number: registrationNumber.trim() || "KMC-2026-8841",
          languages: doctorLanguages,
          consultation_fee_inr: Number(feeInr) || 400,
          accepted_schemes: acceptedSchemes,
        };
      } else {
        payload = {
          name: trimmedName,
          password: password.trim(),
          role: "driver",
          hospital_id: driverHospitalId,
          phone: driverPhone.trim() || "+91 98455 00000",
          vehicle_number: vehicleNumber.trim() || "KA-01-AB-1234",
          ambulance_type: ambulanceType,
          base_location: baseLocation.trim() || "Bengaluru",
        };
      }

      const session = await api.authSignup(payload);
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!loginIdentifier.trim() || password.trim().length < 4) {
      setError("Enter your Full Name (or Phone) and 4-digit PIN / Password.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const session = await api.authLogin({
        identifier: loginIdentifier.trim(),
        password: password.trim(),
        role,
      });
      sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
      onSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  const roleCards = [
    {
      id: "patient" as const,
      title: "Patient",
      desc: "Hospitals, Sahayak & SOS",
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
      desc: "Hospital Queue & E-Rx",
      icon: <Stethoscope className="w-6 h-6" />,
      activeClasses: "border-[#0284C7] bg-sky-50/70 text-[#0284C7] ring-2 ring-sky-500/20",
    },
    {
      id: "driver" as const,
      title: "Ambulance Driver",
      desc: "Atomic SOS Dispatch",
      icon: (
        <div className="flex items-center gap-1">
          <Ambulance className="w-5 h-5" />
          <Siren className="w-4 h-4" />
        </div>
      ),
      activeClasses: "border-[#DC2626] bg-red-50/70 text-[#DC2626] ring-2 ring-red-500/20",
    },
  ];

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

      <div className="max-w-2xl w-full mx-auto bg-white rounded-3xl border border-[#E2E8F0] shadow-lg p-6 sm:p-10 space-y-6">
        <div className="text-center space-y-3">
          <div className="inline-flex justify-center">
            <CareSyncLogo />
          </div>
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
              CareSync Clinical Portal
            </h1>
            <p className="text-sm sm:text-base text-[#334155] mt-1">
              Sign up or log in with your real role — each browser tab maintains an isolated session.
            </p>
          </div>
        </div>

        {/* Sign Up vs Log In Tabs */}
        <div className="grid grid-cols-2 gap-2 bg-[#F8FAFC] p-1.5 rounded-2xl border border-[#E2E8F0]">
          <button
            type="button"
            onClick={() => {
              setAuthTab("signup");
              setError("");
            }}
            className={`py-2.5 px-4 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all ${
              authTab === "signup"
                ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                : "text-[#334155] hover:text-[#0F172A]"
            }`}
          >
            <UserPlus className="w-4 h-4" />
            <span>Sign Up (Create Account)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthTab("login");
              setError("");
            }}
            className={`py-2.5 px-4 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all ${
              authTab === "login"
                ? "bg-white text-[#0284C7] shadow-sm border border-[#E2E8F0]"
                : "text-[#334155] hover:text-[#0F172A]"
            }`}
          >
            <LogIn className="w-4 h-4" />
            <span>Log In (Existing Account)</span>
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm font-semibold text-[#DC2626] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {authTab === "login" ? (
          <form onSubmit={handleLogin} className="space-y-5">
            <div>
              <span className="block text-sm font-bold text-[#0F172A] mb-2">Select Your Role</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {roleCards.map((card) => {
                  const selected = role === card.id;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => setRole(card.id)}
                      className={`p-3.5 rounded-2xl border-2 text-left transition-all flex sm:flex-col items-center sm:items-start gap-2.5 ${
                        selected
                          ? card.activeClasses
                          : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-slate-300 text-[#0F172A]"
                      }`}
                    >
                      <div className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
                        {card.icon}
                      </div>
                      <div className="text-sm font-extrabold text-[#0F172A]">{card.title}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                {role === "doctor"
                  ? "Full Name or NMC ID"
                  : role === "driver"
                  ? "Full Name, Phone, or Vehicle Number"
                  : "Full Name or Phone (+91)"}
              </label>
              <input
                type="text"
                autoFocus
                required
                value={loginIdentifier}
                onChange={(e) => setLoginIdentifier(e.target.value)}
                placeholder="Enter your registered name or phone"
                className="w-full px-4 py-3.5 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-base font-semibold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                Password / 4-Digit PIN
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-[#475569] absolute left-3.5 top-4" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password or 4-digit PIN"
                  className="w-full pl-10 pr-4 py-3.5 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-base font-semibold text-[#0F172A] focus:outline-none focus:border-[#0284C7]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-4 px-6 rounded-2xl bg-[#0284C7] hover:bg-sky-700 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
              <span>{submitting ? "Logging In..." : "Log In to Dashboard →"}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignup} className="space-y-6">
            {/* STEP 1: Name, Password/PIN & Role */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div className="sm:col-span-7">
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
                    className="w-full px-4 py-3 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-base font-semibold text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block text-sm font-bold text-[#0F172A] mb-1.5">
                    Password / 4-Digit PIN *
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#475569] absolute left-3 top-3.5" />
                    <input
                      type="password"
                      required
                      minLength={4}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Min 4 chars"
                      className="w-full pl-9 pr-3 py-3 rounded-xl border-2 border-[#CBD5E1] bg-[#F8FAFC] focus:bg-white text-base font-semibold text-[#0F172A] focus:outline-none focus:border-[#0D9488]"
                    />
                  </div>
                </div>
              </div>

              <div>
                <span className="block text-sm font-bold text-[#0F172A] mb-2">
                  Select Your Role *
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {roleCards.map((card) => {
                    const selected = role === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => setRole(card.id)}
                        className={`p-3.5 rounded-2xl border-2 text-left transition-all flex sm:flex-col items-center sm:items-start gap-2.5 ${
                          selected
                            ? card.activeClasses
                            : "border-[#E2E8F0] bg-[#F8FAFC] hover:border-slate-300 text-[#0F172A]"
                        }`}
                      >
                        <div className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] flex items-center justify-center shrink-0">
                          {card.icon}
                        </div>
                        <div>
                          <div className="text-sm font-extrabold text-[#0F172A]">{card.title}</div>
                          <div className="text-xs text-[#334155]">{card.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* STEP 2: Role-Specific Fields */}
            <div className="pt-4 border-t border-[#E2E8F0] space-y-4">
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
                        className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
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
                      Blood Group (For Emergency SOS)
                    </label>
                    <select
                      value={bloodGroup}
                      onChange={(e) => setBloodGroup(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-extrabold text-[#DC2626]"
                    >
                      {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                        <option key={bg} value={bg}>
                          {bg}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Phone (+91)</label>
                    <input
                      type="text"
                      value={patientPhone}
                      onChange={(e) => setPatientPhone(e.target.value)}
                      placeholder="+91 98450 12345"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">
                      Preferred Language (Sahayak Voice)
                    </label>
                    <select
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                    >
                      {LANG_OPTIONS.map((l) => (
                        <option key={l}>{l}</option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1">
                      Allergies / Chronic Conditions
                    </label>
                    <input
                      type="text"
                      value={allergiesText}
                      onChange={(e) => setAllergiesText(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium mb-2"
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {ALLERGY_CHIPS.map((chip) => {
                        const active = allergiesText.split(",").map((s) => s.trim()).includes(chip);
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
                      Insurance / Govt Scheme
                    </label>
                    <select
                      value={patientScheme}
                      onChange={(e) => setPatientScheme(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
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
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#0284C7]" />
                      <span>Select Affiliated Bengaluru Hospital *</span>
                    </label>
                    <select
                      value={doctorHospitalId}
                      onChange={(e) => setDoctorHospitalId(Number(e.target.value))}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-sky-200 bg-[#F8FAFC] text-sm font-bold text-[#0F172A]"
                    >
                      {hospitals.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} ({h.hospital_type} · {h.area}) — {h.status}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">
                      Medical Specialty
                    </label>
                    <select
                      value={specialty}
                      onChange={(e) => setSpecialty(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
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
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">
                      Consultation Fee (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={feeInr}
                      onChange={(e) => setFeeInr(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-bold text-[#334155] mb-1">
                      Languages Spoken
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {LANG_OPTIONS.map((lang) => {
                        const active = doctorLanguages.includes(lang);
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() => toggleMulti(doctorLanguages, lang, setDoctorLanguages)}
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                              active
                                ? "bg-[#0284C7] text-white border-[#0284C7]"
                                : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]"
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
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
                            className={`inline-flex items-center gap-1 px-3 py-1 rounded-xl text-xs font-bold border ${
                              active
                                ? "bg-teal-50 text-[#0D9488] border-[#0D9488]"
                                : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]"
                            }`}
                          >
                            {active && <Check className="w-3 h-3" />}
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
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-[#334155] mb-1 flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#DC2626]" />
                      <span>Select Base Hospital / Area *</span>
                    </label>
                    <select
                      value={driverHospitalId}
                      onChange={(e) => {
                        const hid = Number(e.target.value);
                        setDriverHospitalId(hid);
                        const h = hospitals.find((x) => x.id === hid);
                        if (h) setBaseLocation(`${h.name} (${h.area})`);
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl border-2 border-red-200 bg-[#F8FAFC] text-sm font-bold text-[#0F172A]"
                    >
                      {hospitals.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name} · {h.area}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Phone (+91)</label>
                    <input
                      type="text"
                      value={driverPhone}
                      onChange={(e) => setDriverPhone(e.target.value)}
                      placeholder="+91 98455 12345"
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium tabular-nums"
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
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Ambulance Type</label>
                    <select
                      value={ambulanceType}
                      onChange={(e) => setAmbulanceType(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
                    >
                      <option value="Basic Life Support (BLS)">Basic Life Support (BLS)</option>
                      <option value="Advanced Life Support (ALS)">Advanced Life Support (ALS)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#334155] mb-1">Base Area</label>
                    <input
                      type="text"
                      value={baseLocation}
                      onChange={(e) => setBaseLocation(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm font-medium"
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
                  <span>Creating Account...</span>
                </>
              ) : (
                <>
                  <span>Create Account & Continue to Dashboard</span>
                  <ArrowRight className="w-5 h-5" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
