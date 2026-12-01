"use client";

import React, { useState } from "react";
import {
  Activity,
  Ambulance,
  Bell,
  Building2,
  Calendar,
  Check,
  Clock,
  Database,
  Droplets,
  FileText,
  Pill,
  Printer,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  UserPlus,
  Video,
} from "lucide-react";
import {
  AppSection,
  Appointment,
  MedicalReport,
  MedicationReminder,
  Patient,
  Prescription,
  SOSAlert,
} from "@/lib/types";

interface PatientDashboardProps {
  patient: Patient | null;
  patients: Patient[];
  onSelectPatient: (patientId: number) => void;
  appointments: Appointment[];
  reminders: MedicationReminder[];
  prescriptions: Prescription[];
  reports: MedicalReport[];
  activePatientSOS: SOSAlert | null;
  onToggleReminder: (reminderId: number) => Promise<void>;
  onNavigate: (section: AppSection) => void;
  onOpenAIReport: (report?: MedicalReport) => void;
  onOpenAISymptoms: () => void;
  onOpenSOS: () => void;
  onOrderFromPrescription: (rx: Prescription) => void;
  onJoinVideoCall: (appt: Appointment) => void;
  onOpenDataManager: (tab?: "reset" | "add", role?: "patient" | "doctor" | "driver") => void;
}

export function PatientDashboard({
  patient,
  patients,
  onSelectPatient,
  appointments,
  reminders,
  prescriptions,
  reports,
  activePatientSOS,
  onToggleReminder,
  onNavigate,
  onOpenAIReport,
  onOpenAISymptoms,
  onOpenSOS,
  onOrderFromPrescription,
  onJoinVideoCall,
  onOpenDataManager,
}: PatientDashboardProps) {
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [selectedSMS, setSelectedSMS] = useState<MedicationReminder | null>(null);
  const [printingRx, setPrintingRx] = useState<Prescription | null>(null);

  if (!patient) {
    return (
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-8 sm:p-10 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0D9488] mx-auto">
          <UserPlus className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-[#0F172A]">No Patient Profiles Added Yet</h2>
        <p className="text-sm text-[#334155] max-w-md mx-auto">
          Your patient database is currently empty. Add your own custom patient profile or restore
          sample Bengaluru demo data anytime.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenDataManager("add", "patient")}
            className="px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Add My Patient</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDataManager("reset", "patient")}
            className="px-5 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] hover:bg-slate-100 text-[#0F172A] text-sm font-bold inline-flex items-center gap-2"
          >
            <Database className="w-4 h-4 text-[#0284C7]" />
            <span>Manage / Reset Data</span>
          </button>
        </div>
      </section>
    );
  }

  async function handleToggle(id: number) {
    setTogglingId(id);
    try {
      await onToggleReminder(id);
    } finally {
      setTogglingId(null);
    }
  }

  function handlePrintPrescription(rx: Prescription) {
    setPrintingRx(rx);
    const html = `<!doctype html>
<html><head><title>CareSync E-Prescription #${rx.id}</title>
<style>
  body { font-family: Arial, sans-serif; color: #0F172A; padding: 32px; max-width: 720px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; border-bottom: 2px solid #0D9488; padding-bottom: 12px; margin-bottom: 20px; }
  .brand { font-size: 22px; font-weight: 800; color: #0D9488; }
  .meta { font-size: 13px; color: #475569; line-height: 1.5; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th, td { border: 1px solid #E2E8F0; padding: 10px; text-align: left; font-size: 13px; }
  th { background: #F8FAFC; }
  .footer { margin-top: 28px; font-size: 12px; color: #475569; border-top: 1px solid #E2E8F0; padding-top: 12px; }
</style></head><body>
  <div class="header">
    <div><div class="brand">CareSync Digital E-Prescription</div><div class="meta">ABDM Compliant · Bengaluru Clinical Network</div></div>
    <div class="meta" style="text-align:right"><strong>${rx.doctor_name}</strong><br/>Reg No: ${rx.doctor_reg_no}<br/>Date: ${rx.issued_date}</div>
  </div>
  <div class="meta">
    <strong>Patient:</strong> ${patient?.name || "Aarav Deshmukh"} (${patient?.age || 34}Y / ${patient?.gender || "Male"}) ·
    <strong>ABHA ID:</strong> ${patient?.abha_id || "91-4821-7734-1092"} ·
    <strong>Diagnosis:</strong> ${rx.diagnosis}
  </div>
  <table>
    <thead><tr><th>Medicine</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr></thead>
    <tbody>
      ${rx.items
        .map(
          (it) =>
            `<tr><td><strong>${it.medicine_name}</strong></td><td>${it.dosage}</td><td>${it.frequency}</td><td>${it.duration}</td><td>${it.instructions}</td></tr>`
        )
        .join("")}
    </tbody>
  </table>
  <p class="meta" style="margin-top:16px"><strong>Clinical Notes:</strong> ${rx.notes}</p>
  <div class="footer">Electronically signed by ${rx.doctor_name} (${rx.doctor_reg_no}). Valid across CareSync Partner Pharmacies in India.</div>
</body></html>`;
    const win = window.open("", "_blank", "width=820,height=700");
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 250);
    }
  }

  return (
    <div className="space-y-6">
      {activePatientSOS && activePatientSOS.status.toLowerCase() !== "resolved" && (
        <div className="rounded-2xl border-2 border-[#DC2626] bg-red-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 animate-pulse">
              <Ambulance className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold uppercase tracking-wider px-2 py-0.5 rounded bg-[#DC2626] text-white">
                  Live SOS #{activePatientSOS.id} · {activePatientSOS.status}
                </span>
                <span className="text-sm font-bold text-[#0F172A] tabular-nums">
                  ETA: {activePatientSOS.eta_minutes} mins ({activePatientSOS.distance_km} km away)
                </span>
              </div>
              <p className="text-sm text-[#334155] mt-1">
                Dispatch Location: {activePatientSOS.address || activePatientSOS.location_label} ·{" "}
                {activePatientSOS.driver_name ? (
                  <>
                    Driver: <strong className="text-[#0F172A]">{activePatientSOS.driver_name}</strong>
                    {activePatientSOS.driver_phone ? ` (${activePatientSOS.driver_phone})` : ""} · Vehicle{" "}
                    <strong className="text-[#0D9488]">{activePatientSOS.driver_vehicle}</strong>
                  </>
                ) : (
                  <strong className="text-[#0F172A]">Broadcasting to nearest Bengaluru Ambulance...</strong>
                )}
              </p>
            </div>
          </div>
          <div className="text-xs font-semibold text-[#DC2626] bg-white px-3.5 py-2 rounded-xl border border-red-200">
            {activePatientSOS.driver_name
              ? "Ambulance Accepted & En Route"
              : "Hospital Triage & Drivers Notified"}
          </div>
        </div>
      )}

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A]">
                Namaskara, {patient.name}
              </h1>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-teal-50 text-[#0D9488] border border-teal-200 tabular-nums">
                <ShieldCheck className="w-3.5 h-3.5" />
                ABHA: {patient.abha_id}
              </span>
            </div>
            <p className="text-sm text-[#334155]">
              {patient?.age} yrs · {patient?.gender} · {patient?.phone} · {patient?.city}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
              <span className="text-[#334155]">Blood Group: </span>
              <strong className="text-[#DC2626] font-bold">{patient?.blood_group || "O+"}</strong>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
              <span className="text-[#334155]">Allergies: </span>
              <strong className="text-[#0F172A]">
                {patient?.allergies?.join(", ") || "None"}
              </strong>
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-sky-50 border border-sky-200 text-xs text-[#0284C7] font-semibold">
              {patient?.insurance_scheme || "Ayushman Bharat PM-JAY"}
            </div>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-[#E2E8F0] grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <button
            type="button"
            onClick={() => onNavigate("hospitals")}
            className="flex items-center gap-2.5 p-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-left shadow-sm transition-colors"
          >
            <Building2 className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-xs font-extrabold">Browse Hospitals</div>
              <div className="text-xs text-teal-100">Bengaluru Directory</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("doctors")}
            className="flex items-center gap-2.5 p-3.5 rounded-xl bg-teal-50 hover:bg-teal-100/80 border border-teal-200 text-left transition-colors"
          >
            <Stethoscope className="w-5 h-5 text-[#0D9488] shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Book Consultation</div>
              <div className="text-sm text-[#334155]">Video & Clinic Slots</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenAIReport(reports[0])}
            className="flex items-center gap-2.5 p-3.5 rounded-xl bg-sky-50 hover:bg-sky-100/80 border border-sky-200 text-left transition-colors"
          >
            <Sparkles className="w-5 h-5 text-[#0284C7] shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Explain Lab Report (AI)</div>
              <div className="text-sm text-[#334155]">Biomarker Simplifier</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("pharmacy")}
            className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-left transition-colors"
          >
            <Pill className="w-5 h-5 text-[#0D9488] shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Order Medicines</div>
              <div className="text-sm text-[#334155]">E-Rx Auto-Fill Cart</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("blood-bank")}
            className="flex items-center gap-2.5 p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-slate-100 border border-[#E2E8F0] text-left transition-colors"
          >
            <Droplets className="w-5 h-5 text-[#DC2626] shrink-0" />
            <div>
              <div className="text-xs font-bold text-[#0F172A]">Blood Bank</div>
              <div className="text-sm text-[#334155]">Live Units & Camps</div>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenSOS}
            className="col-span-2 sm:col-span-1 flex items-center gap-2.5 p-3.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-left shadow-sm transition-colors"
          >
            <Ambulance className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-xs font-extrabold">EMERGENCY SOS</div>
              <div className="text-xs text-red-100">Instant Dispatch</div>
            </div>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#0D9488]" />
              <h2 className="text-lg font-bold text-[#0F172A]">Upcoming Appointments</h2>
            </div>
            <button
              type="button"
              onClick={onOpenAISymptoms}
              className="text-xs font-semibold text-[#0284C7] hover:underline flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>AI Symptom Triage</span>
            </button>
          </div>

          {appointments.length === 0 ? (
            <div className="p-6 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-sm text-[#334155]">
              No appointments scheduled yet. Click &ldquo;Browse Hospitals&rdquo; or &ldquo;Book Consultation&rdquo; to book with an available doctor.
            </div>
          ) : (
            <div className="space-y-3">
              {appointments.map((appt) => {
                const normStatus = appt.status.toLowerCase();
                const isPending = normStatus === "pending" || normStatus === "scheduled";
                const isAccepted = normStatus === "accepted" || normStatus === "in-progress";
                const isCompleted = normStatus === "completed";
                return (
                <div
                  key={appt.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-sm text-[#0F172A]">{appt.doctor_name}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-teal-50 text-[#0D9488] font-semibold">
                        {appt.doctor_specialty}
                      </span>
                      {appt.preferred_language && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-sky-50 text-[#0284C7] border border-sky-200 font-semibold">
                          {appt.preferred_language}
                        </span>
                      )}
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          isCompleted
                            ? "bg-emerald-100 text-[#10B981]"
                            : isAccepted
                            ? "bg-emerald-100 text-[#0F766E] border border-emerald-200"
                            : "bg-amber-100 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {isPending
                          ? "Pending Doctor Acceptance"
                          : isAccepted
                          ? "Accepted · Video Ready"
                          : appt.status}
                      </span>
                    </div>
                    <p className="text-sm text-[#334155]">{appt.doctor_hospital}</p>
                    <p className="text-xs text-[#0F172A] line-clamp-1">
                      <span className="text-[#334155]">Intake: </span>
                      {appt.symptoms_summary}
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0 space-y-2">
                    <div className="flex sm:justify-end items-center gap-1.5 text-xs font-bold text-[#0F172A] tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
                      <span>
                        {appt.slot_date} · {appt.slot_time}
                      </span>
                    </div>
                    <div className="flex sm:justify-end items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#334155]">
                        {appt.consultation_type}
                      </span>
                      {isAccepted && (
                        <button
                          type="button"
                          onClick={() => onJoinVideoCall(appt)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold shadow-sm"
                        >
                          <Video className="w-3.5 h-3.5" />
                          <span>Join Live Video Call</span>
                        </button>
                      )}
                      {isPending && (
                        <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold">
                          Awaiting Doctor...
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#0284C7]" />
              <h2 className="text-lg font-bold text-[#0F172A]">Schedule & SMS Alerts</h2>
            </div>
            <span className="text-xs font-semibold text-[#10B981] tabular-nums">
              {reminders.filter((r) => r.taken_today).length}/{reminders.length} Done
            </span>
          </div>

          <div className="space-y-2.5">
            {reminders.map((rem) => (
              <div
                key={rem.id}
                className={`rounded-xl border p-3.5 transition-colors ${
                  rem.taken_today
                    ? "bg-emerald-50/50 border-emerald-200"
                    : "bg-[#F8FAFC] border-[#E2E8F0]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#334155] tabular-nums">
                        {rem.schedule_time}
                      </span>
                      <span className="text-xs font-semibold text-[#0284C7]">
                        {rem.reminder_type}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-[#0F172A] mt-1.5">{rem.title}</h3>
                    <p className="text-sm text-[#334155]">{rem.dosage}</p>
                  </div>

                  <button
                    type="button"
                    disabled={togglingId === rem.id}
                    onClick={() => handleToggle(rem.id)}
                    className={`shrink-0 flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      rem.taken_today
                        ? "bg-[#10B981] text-white border-[#10B981]"
                        : "bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#0D9488]"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>{rem.taken_today ? "Taken" : "Mark Taken"}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedSMS(selectedSMS?.id === rem.id ? null : rem)}
                  className="mt-2 text-xs font-medium text-[#0284C7] hover:underline"
                >
                  {selectedSMS?.id === rem.id ? "Hide SMS Preview" : "Preview SMS Notification"}
                </button>

                {selectedSMS?.id === rem.id && (
                  <div className="mt-2 p-2.5 rounded-lg bg-slate-900 text-slate-100 text-xs leading-relaxed">
                    <span className="text-teal-300 font-semibold">SMS to {patient?.phone}: </span>
                    {rem.sms_preview}
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="w-5 h-5 text-[#0D9488]" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              Digital Health Vault (ABDM Linked)
            </h2>
          </div>
          <span className="text-sm text-[#334155]">
            Instant printable E-Prescriptions & AI-explained Lab Reports
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
              Past E-Prescriptions ({prescriptions.length})
            </h3>
            {prescriptions.map((rx) => (
              <div
                key={rx.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-sm text-[#0F172A]">{rx.diagnosis}</h4>
                    <p className="text-sm text-[#334155]">
                      {rx.doctor_name} ({rx.doctor_reg_no}) · Issued {rx.issued_date}
                    </p>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-teal-50 text-[#0D9488] border border-teal-200 tabular-nums">
                    {rx.items.length} Meds
                  </span>
                </div>

                <ul className="text-xs text-[#0F172A] space-y-1 bg-white p-3 rounded-lg border border-[#E2E8F0]">
                  {rx.items.map((item, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2">
                      <span className="font-medium">{item.medicine_name}</span>
                      <span className="text-[#334155] tabular-nums">
                        {item.frequency} · {item.duration}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handlePrintPrescription(rx)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#0D9488]" />
                    <span>Download / Print E-Rx</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOrderFromPrescription(rx)}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                  >
                    <Pill className="w-3.5 h-3.5" />
                    <span>Auto-Fill Pharmacy Cart</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
              Uploaded Lab Reports ({reports.length})
            </h3>
            {reports.map((rep) => (
              <div
                key={rep.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5">
                    <div className="p-2 rounded-lg bg-sky-50 border border-sky-200 text-[#0284C7]">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-sm text-[#0F172A]">{rep.title}</h4>
                      <p className="text-sm text-[#334155]">
                        {rep.lab_name} · {rep.report_date}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-white border border-[#E2E8F0] text-[#334155]">
                    {rep.report_type}
                  </span>
                </div>

                <p className="text-sm text-[#334155] font-mono bg-white p-2.5 rounded-lg border border-[#E2E8F0] line-clamp-3 whitespace-pre-line">
                  {rep.raw_text}
                </p>

                <button
                  type="button"
                  onClick={() => onOpenAIReport(rep)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0284C7] hover:bg-sky-700 text-white text-xs font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Explain Biomarkers with AI</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {printingRx && (
        <span className="sr-only">Prepared print preview for prescription #{printingRx.id}</span>
      )}
    </div>
  );
}
