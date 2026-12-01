"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ClipboardList,
  Database,
  Mic,
  MicOff,
  PhoneOff,
  Plus,
  Send,
  Sparkles,
  Stethoscope,
  Trash2,
  UserPlus,
  Video,
  VideoOff,
} from "lucide-react";
import { api } from "@/lib/api";
import { Appointment, Doctor, Medicine, PrescriptionItem } from "@/lib/types";

interface DoctorDashboardProps {
  doctors: Doctor[];
  selectedDoctorId: number | null;
  onSelectDoctor: (id: number) => void;
  appointments: Appointment[];
  medicines: Medicine[];
  onRefresh: () => Promise<void>;
  onAppointmentUpdated?: (appt: Appointment) => void;
  onJoinVideoCall: (appt: Appointment) => void;
  onOpenDataManager: (tab?: "reset" | "add", role?: "patient" | "doctor" | "driver") => void;
}

export function DoctorDashboard({
  doctors,
  selectedDoctorId,
  onSelectDoctor,
  appointments,
  medicines,
  onRefresh,
  onAppointmentUpdated,
  onJoinVideoCall,
  onOpenDataManager,
}: DoctorDashboardProps) {
  const currentDoctor = doctors.find((d) => d.id === selectedDoctorId) || doctors[0] || null;

  const doctorQueue = currentDoctor
    ? appointments.filter((a) => a.doctor_id === currentDoctor.id)
    : [];
  const [activeApptId, setActiveApptId] = useState<number | null>(doctorQueue[0]?.id || null);
  const activeAppt = doctorQueue.find((a) => a.id === activeApptId) || doctorQueue[0] || null;

  const [inCall, setInCall] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [callSeconds, setCallSeconds] = useState(0);

  const [newSlotDate, setNewSlotDate] = useState(new Date().toISOString().slice(0, 10));
  const [newSlotTime, setNewSlotTime] = useState("06:30 PM");
  const [slotSaving, setSlotSaving] = useState(false);

  const [diagnosis, setDiagnosis] = useState("Acute Viral Pyrexia with Mild Myalgia");
  const [medSearch, setMedSearch] = useState("");
  const [rxItems, setRxItems] = useState<PrescriptionItem[]>([
    {
      medicine_name: "Dolo 650mg Tablet",
      dosage: "650 mg",
      frequency: "1-0-1 (After food)",
      duration: "5 Days",
      instructions: "Take for fever > 100°F",
    },
  ]);
  const [rxNotes, setRxNotes] = useState(
    "Adequate oral hydration (2.5L/day). Avoid Penicillin antibiotics. Review if fever persists beyond 72 hours."
  );
  const [sendingRx, setSendingRx] = useState(false);
  const [rxFeedback, setRxFeedback] = useState("");
  const [acceptingApptId, setAcceptingApptId] = useState<number | null>(null);
  const [queueError, setQueueError] = useState("");

  useEffect(() => {
    if (!inCall) {
      setCallSeconds(0);
      return;
    }
    const timer = setInterval(() => setCallSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [inCall]);

  async function handleStatusChange(status: Doctor["availability_status"]) {
    if (!currentDoctor) return;
    await api.updateDoctorStatus(currentDoctor.id, status);
    await onRefresh();
  }

  async function handleAcceptAppointment(appt: Appointment) {
    if (!currentDoctor) return;
    setAcceptingApptId(appt.id);
    setQueueError("");
    try {
      const updated = await api.acceptAppointment(appt.id, currentDoctor.id);
      onAppointmentUpdated?.(updated);
      setActiveApptId(updated.id);
    } catch (err) {
      setQueueError(
        err instanceof Error ? err.message : "Failed to accept appointment."
      );
      await onRefresh();
    } finally {
      setAcceptingApptId(null);
    }
  }

  async function handleAddSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!currentDoctor || !newSlotDate || !newSlotTime) return;
    setSlotSaving(true);
    try {
      await api.addDoctorSlot(currentDoctor.id, newSlotDate, newSlotTime);
      await onRefresh();
    } finally {
      setSlotSaving(false);
    }
  }

  function addMedicineToRx(med: Medicine) {
    setRxItems((prev) => [
      ...prev,
      {
        medicine_name: med.name,
        dosage: med.pack_size.includes("Tablet") ? "1 Tablet" : "1 Capsule",
        frequency: "1-0-1",
        duration: "5 Days",
        instructions: "After meals",
      },
    ]);
    setMedSearch("");
  }

  async function handleSendPrescription(e: React.FormEvent) {
    e.preventDefault();
    if (!currentDoctor || !activeAppt || rxItems.length === 0) return;
    setSendingRx(true);
    setRxFeedback("");
    try {
      await api.createPrescription({
        appointment_id: activeAppt.id,
        patient_id: activeAppt.patient_id,
        doctor_id: currentDoctor.id,
        diagnosis,
        items: rxItems,
        notes: rxNotes,
      });
      setRxFeedback(
        `E-Prescription sent to ${activeAppt.patient_name}'s Digital Health Vault & marked Completed!`
      );
      setInCall(false);
      await onRefresh();
    } finally {
      setSendingRx(false);
    }
  }

  const filteredMeds = medSearch.trim()
    ? medicines.filter(
        (m) =>
          m.name.toLowerCase().includes(medSearch.toLowerCase()) ||
          m.generic_name.toLowerCase().includes(medSearch.toLowerCase())
      )
    : medicines.slice(0, 5);

  const formattedTime = `${String(Math.floor(callSeconds / 60)).padStart(2, "0")}:${String(
    callSeconds % 60
  ).padStart(2, "0")}`;

  if (!currentDoctor) {
    return (
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-8 sm:p-10 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-[#0284C7] mx-auto">
          <Stethoscope className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-[#0F172A]">No Doctors Added Yet</h2>
        <p className="text-sm text-[#334155] max-w-md mx-auto">
          Click &ldquo;Manage / Reset Data&rdquo; to add your own Doctor profile (NMC ID, specialty,
          fee in ₹, and slots) or restore sample Bengaluru doctors.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenDataManager("add", "doctor")}
            className="px-5 py-2.5 rounded-xl bg-[#0284C7] hover:bg-sky-700 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Add My Doctor</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDataManager("reset", "doctor")}
            className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-slate-100 text-[#0F172A] text-sm font-bold inline-flex items-center gap-2"
          >
            <Database className="w-4 h-4 text-[#0D9488]" />
            <span>Manage / Reset Data</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0D9488]">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                {doctors.length > 1 ? (
                  <select
                    value={currentDoctor.id}
                    onChange={(e) => onSelectDoctor(Number(e.target.value))}
                    className="text-lg font-bold text-[#0F172A] bg-transparent border-b border-dashed border-[#CBD5E1] focus:outline-none"
                  >
                    {doctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.specialty})
                      </option>
                    ))}
                  </select>
                ) : (
                  <h1 className="text-lg sm:text-xl font-bold text-[#0F172A]">
                    {currentDoctor.name}{" "}
                    <span className="text-sm font-semibold text-[#334155]">
                      ({currentDoctor.specialty})
                    </span>
                  </h1>
                )}
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0284C7] border border-sky-200 tabular-nums">
                  NMC / {currentDoctor?.registration_number}
                </span>
              </div>
              <p className="text-sm text-[#334155]">{currentDoctor?.hospital_name}</p>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
            Live Status:
          </span>
          <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
            {(["Online", "In-Consultation", "Offline"] as const).map((status) => {
              const active = currentDoctor?.availability_status === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleStatusChange(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? status === "Online"
                        ? "bg-[#10B981] text-white shadow-sm"
                        : status === "In-Consultation"
                        ? "bg-[#0284C7] text-white shadow-sm"
                        : "bg-slate-700 text-white shadow-sm"
                      : "text-[#334155] hover:text-[#0F172A]"
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 space-y-6">
          <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-[#0D9488]" />
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Patient Queue & Pre-Visit AI Briefs
                </h2>
              </div>
              <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#0D9488] tabular-nums">
                {doctorQueue.length} Booked
              </span>
            </div>

            {queueError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#DC2626]">
                {queueError}
              </div>
            )}

            {doctorQueue.length === 0 ? (
              <p className="text-sm text-[#334155] p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                No patients queued for {currentDoctor?.name} yet. When a patient books a slot at {currentDoctor?.hospital_name}, it will appear here automatically within 3 seconds.
              </p>
            ) : (
              <div className="space-y-3">
                {doctorQueue.map((appt) => {
                  const isSelected = activeAppt?.id === appt.id;
                  const normStatus = appt.status.toLowerCase();
                  const isPending = normStatus === "pending" || normStatus === "scheduled";
                  const isAccepted = normStatus === "accepted" || normStatus === "in-progress";
                  return (
                    <div
                      key={appt.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setActiveApptId(appt.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setActiveApptId(appt.id);
                      }}
                      className={`w-full text-left rounded-xl border p-4 space-y-2.5 transition-all cursor-pointer ${
                        isSelected
                          ? "bg-teal-50/40 border-[#0D9488] ring-1 ring-[#0D9488]"
                          : "bg-[#F8FAFC] border-[#E2E8F0] hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm text-[#0F172A]">
                            {appt.patient_name}
                          </span>
                          <span className="text-sm text-[#334155]">
                            {appt.patient_age}Y · {appt.patient_gender}
                          </span>
                          {appt.patient_blood_group && (
                            <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[#DC2626] text-[11px] font-bold">
                              {appt.patient_blood_group}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold uppercase ${
                              isPending
                                ? "bg-amber-100 text-amber-800 border border-amber-300"
                                : isAccepted
                                ? "bg-emerald-100 text-[#0F766E] border border-emerald-300"
                                : "bg-slate-200 text-[#334155]"
                            }`}
                          >
                            {isPending ? "Pending" : isAccepted ? "Accepted" : appt.status}
                          </span>
                          <span className="text-xs font-bold text-[#0D9488] tabular-nums">
                            {appt.slot_time}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 text-xs">
                        {appt.preferred_language && (
                          <span className="px-2 py-0.5 rounded bg-sky-50 border border-sky-200 text-[#0284C7] font-bold">
                            Speaks: {appt.preferred_language}
                          </span>
                        )}
                        {appt.specialist_required && (
                          <span className="px-2 py-0.5 rounded bg-teal-50 border border-teal-200 text-[#0D9488] font-semibold">
                            {appt.specialist_required}
                          </span>
                        )}
                        <span className="px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#334155] tabular-nums">
                          ABHA: {appt.patient_abha_id}
                        </span>
                        {appt.patient_allergies && appt.patient_allergies.length > 0 && (
                          <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-[#DC2626] font-semibold flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3" />
                            Allergy: {appt.patient_allergies.join(", ")}
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 rounded-lg bg-white border border-sky-200/80 text-xs text-[#0F172A] space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-[#0284C7]">
                          <span className="flex items-center gap-1">
                            <Sparkles className="w-3 h-3" />
                            <span>Pre-Visit AI English Brief</span>
                          </span>
                          {appt.ai_pre_visit_brief.includes("Sahayak") && (
                            <span className="px-2 py-0.5 rounded bg-teal-50 text-[#0D9488] border border-teal-200 text-[11px]">
                              Voice Translated
                            </span>
                          )}
                        </div>
                        <p className="text-[#334155] leading-relaxed">{appt.ai_pre_visit_brief}</p>
                      </div>

                      {isPending && (
                        <button
                          type="button"
                          disabled={acceptingApptId === appt.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleAcceptAppointment(appt);
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>
                            {acceptingApptId === appt.id
                              ? "Accepting Consultation..."
                              : "Accept & Start Consultation"}
                          </span>
                        </button>
                      )}

                      {isAccepted && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveApptId(appt.id);
                            onJoinVideoCall(appt);
                          }}
                          className="w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs sm:text-sm font-extrabold flex items-center justify-center gap-2 shadow-sm"
                        >
                          <Video className="w-4 h-4" />
                          <span>Join Live Video Call</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <CalendarPlus className="w-5 h-5 text-[#0284C7]" />
              <h2 className="text-lg font-bold text-[#0F172A]">Slot Schedule Manager</h2>
            </div>

            <div className="flex flex-wrap gap-2">
              {(currentDoctor?.slots || []).map((slot) => (
                <span
                  key={slot.id}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border tabular-nums ${
                    slot.is_booked
                      ? "bg-slate-100 text-[#334155] border-[#E2E8F0] line-through"
                      : "bg-emerald-50 text-[#10B981] border-emerald-200"
                  }`}
                >
                  {slot.date.slice(5)} · {slot.time}
                </span>
              ))}
            </div>

            <form onSubmit={handleAddSlot} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              <input
                type="date"
                value={newSlotDate}
                onChange={(e) => setNewSlotDate(e.target.value)}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              />
              <input
                type="text"
                value={newSlotTime}
                onChange={(e) => setNewSlotTime(e.target.value)}
                placeholder="06:30 PM"
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              />
              <button
                type="submit"
                disabled={slotSaving}
                className="flex items-center justify-center gap-1 rounded-xl bg-[#0284C7] hover:bg-sky-700 text-white text-xs font-semibold py-2 px-3"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{slotSaving ? "Adding..." : "Add Slot"}</span>
              </button>
            </form>
          </section>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Consultation Workspace
                </h2>
                <p className="text-sm text-[#334155]">
                  {activeAppt
                    ? `Active Session: ${activeAppt.patient_name} (${activeAppt.consultation_type})`
                    : "Select a patient from the queue to start consultation"}
                </p>
              </div>
              {inCall && (
                <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-bold text-[#10B981] tabular-nums">
                  LIVE · {formattedTime}
                </span>
              )}
            </div>

            <div className="relative rounded-2xl bg-slate-900 text-white p-6 min-h-[210px] flex flex-col justify-between overflow-hidden">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="text-xs uppercase tracking-wider px-2 py-0.5 rounded bg-teal-500/20 text-teal-300 border border-teal-500/30 font-semibold">
                    End-to-End Encrypted ABDM Telehealth
                  </span>
                  <h3 className="text-lg font-bold mt-2">
                    {activeAppt ? activeAppt.patient_name : "Waiting Room"}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {inCall
                      ? camOn
                        ? "HD Video & Audio connected · Bengaluru Relay"
                        : "Audio-only consultation mode active"
                      : "Click Start Teleconsultation to connect video/audio"}
                  </p>
                </div>

                {activeAppt?.vitals && (
                  <div className="grid grid-cols-2 gap-1.5 text-xs bg-slate-800/90 p-2.5 rounded-xl border border-slate-700 tabular-nums">
                    <div>BP: {activeAppt.vitals.bp || "128/82"}</div>
                    <div>HR: {activeAppt.vitals.hr || "82 bpm"}</div>
                    <div>Temp: {activeAppt.vitals.temp || "99.4°F"}</div>
                    <div>SpO2: {activeAppt.vitals.spo2 || "98%"}</div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-6">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMicOn((m) => !m)}
                    className={`p-2.5 rounded-xl border transition-colors ${
                      micOn
                        ? "bg-slate-800 border-slate-700 text-white"
                        : "bg-red-600 border-red-500 text-white"
                    }`}
                    aria-label="Toggle Mic"
                  >
                    {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => setCamOn((c) => !c)}
                    className={`p-2.5 rounded-xl border transition-colors ${
                      camOn
                        ? "bg-slate-800 border-slate-700 text-white"
                        : "bg-red-600 border-red-500 text-white"
                    }`}
                    aria-label="Toggle Camera"
                  >
                    {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                  </button>
                </div>

                {!inCall ? (
                  <div className="flex flex-wrap gap-2">
                    {activeAppt &&
                    (activeAppt.status.toLowerCase() === "pending" ||
                      activeAppt.status === "Scheduled") ? (
                      <button
                        type="button"
                        disabled={acceptingApptId === activeAppt.id}
                        onClick={() => handleAcceptAppointment(activeAppt)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#10B981] hover:bg-emerald-600 disabled:opacity-50 text-white text-xs font-extrabold shadow"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>
                          {acceptingApptId === activeAppt.id
                            ? "Accepting..."
                            : "Accept & Start Consultation"}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={!activeAppt}
                        onClick={() => activeAppt && onJoinVideoCall(activeAppt)}
                        className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white text-xs font-bold shadow"
                      >
                        <Video className="w-4 h-4" />
                        <span>Join Live Video Call (PeerJS)</span>
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={!activeAppt}
                      onClick={() => setInCall(true)}
                      className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold border border-slate-700"
                    >
                      <span>Test Audio Preview</span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setInCall(false)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Call</span>
                  </button>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#0F172A]">E-Prescription Builder</h2>
                <p className="text-sm text-[#334155]">
                  Signing as {currentDoctor?.name} ({currentDoctor?.registration_number})
                </p>
              </div>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-[#0F172A]">
                Patient: {activeAppt?.patient_name || "Aarav Deshmukh"}
              </span>
            </div>

            {rxFeedback && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                <span>{rxFeedback}</span>
              </div>
            )}

            <form onSubmit={handleSendPrescription} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Clinical Diagnosis
                </label>
                <input
                  type="text"
                  required
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#334155]">
                  Search & Add Medicines from CareSync Formulary
                </label>
                <input
                  type="text"
                  value={medSearch}
                  onChange={(e) => setMedSearch(e.target.value)}
                  placeholder="Search e.g. Dolo 650, Telma 40, Pan-D, Glycomet..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm text-[#0F172A]"
                />
                <div className="flex flex-wrap gap-1.5">
                  {filteredMeds.map((med) => (
                    <button
                      key={med.id}
                      type="button"
                      onClick={() => addMedicineToRx(med)}
                      className="text-xs px-2.5 py-1 rounded-lg bg-teal-50 hover:bg-teal-100 text-[#0D9488] border border-teal-200 font-medium flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{med.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                {rxItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                  >
                    <input
                      type="text"
                      value={item.medicine_name}
                      onChange={(e) =>
                        setRxItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, medicine_name: e.target.value } : x))
                        )
                      }
                      className="sm:col-span-4 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-semibold"
                    />
                    <input
                      type="text"
                      value={item.dosage}
                      onChange={(e) =>
                        setRxItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, dosage: e.target.value } : x))
                        )
                      }
                      placeholder="Dosage"
                      className="sm:col-span-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={item.frequency}
                      onChange={(e) =>
                        setRxItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, frequency: e.target.value } : x))
                        )
                      }
                      placeholder="1-0-1"
                      className="sm:col-span-3 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs tabular-nums"
                    />
                    <input
                      type="text"
                      value={item.duration}
                      onChange={(e) =>
                        setRxItems((prev) =>
                          prev.map((x, i) => (i === idx ? { ...x, duration: e.target.value } : x))
                        )
                      }
                      placeholder="5 Days"
                      className="sm:col-span-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => setRxItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="sm:col-span-1 flex justify-center text-[#DC2626] hover:bg-red-50 p-1.5 rounded-lg"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Clinical Advice & Follow-up Notes
                </label>
                <textarea
                  rows={2}
                  value={rxNotes}
                  onChange={(e) => setRxNotes(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#0F172A]"
                />
              </div>

              <button
                type="submit"
                disabled={sendingRx || !activeAppt || rxItems.length === 0}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2"
              >
                <Send className="w-4 h-4" />
                <span>
                  {sendingRx
                    ? "Issuing Digital E-Rx..."
                    : "Send E-Prescription to Patient Vault"}
                </span>
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
