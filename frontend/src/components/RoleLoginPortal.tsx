"use client";

import React, { useState } from "react";
import {
  Ambulance,
  ArrowRight,
  CheckCircle2,
  Database,
  Droplets,
  Lock,
  Phone,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
} from "lucide-react";
import { CareSyncLogo } from "./CareSyncLogo";
import { AmbulanceDriver, Doctor, Patient, SOSAlert, UserRole } from "@/lib/types";

interface RoleLoginPortalProps {
  patient: Patient | null;
  doctors: Doctor[];
  drivers: AmbulanceDriver[];
  sosAlerts: SOSAlert[];
  totalBloodUnits: number;
  onLogin: (role: UserRole, identifier: string, startSahayak?: boolean) => void;
  onOpenSOS: () => void;
  onOpenAI: () => void;
  onOpenDataManager: () => void;
}

export function RoleLoginPortal({
  patient,
  doctors,
  drivers,
  sosAlerts,
  totalBloodUnits,
  onLogin,
  onOpenSOS,
  onOpenAI,
  onOpenDataManager,
}: RoleLoginPortalProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>("patient");
  const [patientPhone, setPatientPhone] = useState(patient?.phone || "+91 98450 23145");
  const [patientAbha, setPatientAbha] = useState(patient?.abha_id || "91-4821-7734-1092");
  const [doctorReg, setDoctorReg] = useState(doctors[0]?.registration_number || "KMC-84921");
  const [driverVehicle, setDriverVehicle] = useState(drivers[0]?.vehicle_number || "KA-01-AG-4012");
  const [passcode, setPasscode] = useState("2026");

  const onlineDoctors = doctors.filter((d) => d.availability_status === "Online").length;
  const openSOS = sosAlerts.filter((s) => s.status !== "Resolved").length;

  const roleCards: {
    id: UserRole;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
    accentClass: string;
  }[] = [
    {
      id: "patient",
      title: "Patient Portal",
      subtitle: "Book doctors, AI symptom check, lab explainer, vault & pharmacy",
      icon: <User className="w-6 h-6" />,
      accentClass: "text-[#0D9488] bg-teal-50 border-teal-200",
    },
    {
      id: "doctor",
      title: "Doctor Portal",
      subtitle: "Manage queue, AI pre-visit briefs, teleconsult & e-prescriptions",
      icon: <Stethoscope className="w-6 h-6" />,
      accentClass: "text-[#0284C7] bg-sky-50 border-sky-200",
    },
    {
      id: "driver",
      title: "Ambulance Dispatch",
      subtitle: "Live SOS GPS alerts, critical medical cards & rapid navigation",
      icon: <Ambulance className="w-6 h-6" />,
      accentClass: "text-[#DC2626] bg-red-50 border-red-200",
    },
  ];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedRole === "patient") {
      onLogin("patient", patientPhone || patientAbha);
    } else if (selectedRole === "doctor") {
      onLogin("doctor", doctorReg);
    } else {
      onLogin("driver", driverVehicle);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Clean Top Bar */}
      <header className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
          <CareSyncLogo />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenDataManager}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 text-[#334155] border border-[#E2E8F0] text-sm font-semibold transition-colors"
            >
              <Database className="w-4 h-4 text-[#0D9488]" />
              <span className="hidden md:inline">Manage / Reset Data</span>
              <span className="md:hidden">Data</span>
            </button>
            <button
              type="button"
              onClick={onOpenAI}
              className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 text-sm font-semibold transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span>Try AI Symptom Guide</span>
            </button>
            <button
              type="button"
              onClick={onOpenSOS}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold shadow-sm transition-colors"
            >
              <span className="w-2.5 h-2.5 rounded-full bg-white animate-pulse" />
              <span>EMERGENCY SOS</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Live Clinical Network Overview Dashboard Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#334155]">Doctors Available</span>
              <Stethoscope className="w-5 h-5 text-[#0D9488]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {onlineDoctors} <span className="text-base font-medium text-[#475569]">/ {doctors.length} Online</span>
            </div>
            <p className="text-sm text-[#475569] mt-1">Bengaluru KMC Verified Specialists</p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#334155]">Active SOS Alerts</span>
              <Ambulance className="w-5 h-5 text-[#DC2626]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#DC2626] tabular-nums">
              {openSOS} <span className="text-base font-medium text-[#475569]">Live Dispatches</span>
            </div>
            <p className="text-sm text-[#475569] mt-1">{drivers.length} ALS/BLS Units On Standby</p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#334155]">Blood Bank Inventory</span>
              <Droplets className="w-5 h-5 text-[#0284C7]" />
            </div>
            <div className="mt-2 text-3xl font-extrabold text-[#0F172A] tabular-nums">
              {totalBloodUnits} <span className="text-base font-medium text-[#475569]">Units Ready</span>
            </div>
            <p className="text-sm text-[#475569] mt-1">8 Blood Groups Across Bengaluru</p>
          </div>

          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-[#334155]">ABDM & Coverage</span>
              <ShieldCheck className="w-5 h-5 text-[#10B981]" />
            </div>
            <div className="mt-2 text-2xl font-extrabold text-[#0D9488]">PM-JAY & ABHA</div>
            <p className="text-sm text-[#475569] mt-1">Cashless Schemes & Digital Vault</p>
          </div>
        </section>

        {/* Main Split: Role Selection + Clean Sign-In Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Clear Role Cards */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 text-[#0D9488] border border-teal-200 text-xs font-bold uppercase tracking-wider">
                Unified Healthcare Portal · India
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A] mt-3 leading-tight">
                Select Your Role to Enter CareSync Dashboard
              </h1>
              <p className="text-base text-[#334155] mt-2 leading-relaxed">
                Choose how you want to sign in today. Demo credentials are pre-filled so you can
                explore every patient, doctor, and ambulance workflow immediately.
              </p>
            </div>

            <div className="space-y-3.5">
              {roleCards.map((card) => {
                const isSelected = selectedRole === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => setSelectedRole(card.id)}
                    className={`w-full text-left rounded-2xl p-5 border-2 transition-all flex items-start gap-4 ${
                      isSelected
                        ? "bg-white border-[#0D9488] shadow-md ring-2 ring-teal-500/15"
                        : "bg-white/80 border-[#E2E8F0] hover:border-slate-300"
                    }`}
                  >
                    <div
                      className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${card.accentClass}`}
                    >
                      {card.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-[#0F172A]">{card.title}</h2>
                        {isSelected && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0D9488] bg-teal-50 px-2.5 py-1 rounded-full border border-teal-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Selected
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[#334155] mt-1 leading-relaxed">{card.subtitle}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Clean Role Login Form */}
          <div className="lg:col-span-5">
            <form
              onSubmit={handleSubmit}
              className="rounded-2xl bg-white border border-[#E2E8F0] p-6 sm:p-8 shadow-sm space-y-5"
            >
              <div>
                <h2 className="text-xl font-bold text-[#0F172A]">
                  {selectedRole === "patient"
                    ? "Sign In as Patient"
                    : selectedRole === "doctor"
                    ? "Sign In as Doctor"
                    : "Sign In as Ambulance Driver"}
                </h2>
                <p className="text-sm text-[#334155] mt-1">
                  {selectedRole === "patient"
                    ? "Access appointments, AI lab report explainer & e-prescriptions."
                    : selectedRole === "doctor"
                    ? "Manage patient queue, video room & digital prescriptions."
                    : "Connect to live Bengaluru emergency SOS dispatch."}
                </p>
              </div>

              {selectedRole === "patient" && (
                <>
                  <div>
                    <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">
                      Mobile Number (+91)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[#475569] absolute left-3.5 top-3.5" />
                      <input
                        type="text"
                        required
                        value={patientPhone}
                        onChange={(e) => setPatientPhone(e.target.value)}
                        className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-base text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#0D9488] tabular-nums"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">
                      ABHA Health ID (Optional)
                    </label>
                    <input
                      type="text"
                      value={patientAbha}
                      onChange={(e) => setPatientAbha(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-base text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#0D9488] tabular-nums"
                    />
                  </div>
                </>
              )}

              {selectedRole === "doctor" && (
                <div>
                  <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">
                    Select Registered Doctor (NMC / KMC ID)
                  </label>
                  {doctors.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                      No doctors in database. You can sign in to view the empty state or add one via &ldquo;Manage / Reset Data&rdquo;.
                    </div>
                  ) : (
                    <select
                      value={doctorReg}
                      onChange={(e) => setDoctorReg(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-base text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                    >
                      {doctors.map((d) => (
                        <option key={d.id} value={d.registration_number}>
                          {d.name} · {d.registration_number} ({d.specialty})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {selectedRole === "driver" && (
                <div>
                  <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">
                    Ambulance Vehicle & Unit ID
                  </label>
                  {drivers.length === 0 ? (
                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-900">
                      No ambulances in database. Sign in to add yours or use &ldquo;Manage / Reset Data&rdquo;.
                    </div>
                  ) : (
                    <select
                      value={driverVehicle}
                      onChange={(e) => setDriverVehicle(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-base text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#DC2626]"
                    >
                      {drivers.map((drv) => (
                        <option key={drv.id} value={drv.vehicle_number}>
                          {drv.vehicle_number} · {drv.name} ({drv.ambulance_type})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm font-semibold text-[#0F172A] mb-1.5">
                  Demo PIN / OTP
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#475569] absolute left-3.5 top-3.5" />
                  <input
                    type="password"
                    required
                    value={passcode}
                    onChange={(e) => setPasscode(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-base text-[#0F172A] font-medium focus:outline-none focus:ring-2 focus:ring-[#0D9488] tabular-nums"
                  />
                </div>
                <p className="text-xs text-[#475569] mt-1.5">
                  Pre-filled demo credentials ready — click below to enter immediately.
                </p>
              </div>

              <button
                type="submit"
                className={`w-full py-3.5 px-5 rounded-xl text-white font-bold text-base flex items-center justify-center gap-2 shadow-sm transition-colors ${
                  selectedRole === "doctor"
                    ? "bg-[#0284C7] hover:bg-sky-700"
                    : selectedRole === "driver"
                    ? "bg-[#DC2626] hover:bg-red-700"
                    : "bg-[#0D9488] hover:bg-[#0F766E]"
                }`}
              >
                <span>
                  Enter{" "}
                  {selectedRole === "patient"
                    ? "Patient"
                    : selectedRole === "doctor"
                    ? "Doctor"
                    : "Ambulance"}{" "}
                  Dashboard
                </span>
                <ArrowRight className="w-5 h-5" />
              </button>

              {selectedRole === "patient" && (
                <button
                  type="button"
                  onClick={() => onLogin("patient", patientPhone || patientAbha, true)}
                  className="w-full py-3 px-4 rounded-xl bg-teal-50 hover:bg-teal-100 text-[#0D9488] border border-teal-200 font-bold text-sm flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>Enter Easy Voice Mode (CareSync Sahayak)</span>
                </button>
              )}
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
