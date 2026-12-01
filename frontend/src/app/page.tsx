"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertCircle, LayoutDashboard, Mic, RefreshCw, Sparkles } from "lucide-react";
import { AIAssistantDrawer } from "@/components/AIAssistantDrawer";
import { BloodBankModule } from "@/components/BloodBankModule";
import { DoctorDashboard } from "@/components/DoctorDashboard";
import { DoctorDirectory } from "@/components/DoctorDirectory";
import { DriverDashboard } from "@/components/DriverDashboard";
import { InsuranceExplorer } from "@/components/InsuranceExplorer";
import { Navbar } from "@/components/Navbar";
import { PatientDashboard } from "@/components/PatientDashboard";
import { PharmacyModule } from "@/components/PharmacyModule";
import { RoleLoginPortal } from "@/components/RoleLoginPortal";
import { SahayakVoiceMode } from "@/components/SahayakVoiceMode";
import { SOSModal } from "@/components/SOSModal";
import { api } from "@/lib/api";
import {
  AmbulanceDriver,
  AppSection,
  Appointment,
  BloodRequest,
  BloodStock,
  Doctor,
  DonationCamp,
  InsuranceScheme,
  MedicalReport,
  MedicationReminder,
  Medicine,
  Patient,
  PharmacyOrder,
  Prescription,
  SOSAlert,
  SlotItem,
  UserRole,
} from "@/lib/types";

export default function HomePage() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [role, setRole] = useState<UserRole>("patient");
  const [patientMode, setPatientMode] = useState<"standard" | "voice">("standard");
  const [signedInId, setSignedInId] = useState("");
  const [section, setSection] = useState<AppSection>("dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [patient, setPatient] = useState<Patient | null>(null);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reminders, setReminders] = useState<MedicationReminder[]>([]);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [reports, setReports] = useState<MedicalReport[]>([]);
  const [drivers, setDrivers] = useState<AmbulanceDriver[]>([]);
  const [sosAlerts, setSosAlerts] = useState<SOSAlert[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [orders, setOrders] = useState<PharmacyOrder[]>([]);
  const [bloodStock, setBloodStock] = useState<BloodStock[]>([]);
  const [bloodRequests, setBloodRequests] = useState<BloodRequest[]>([]);
  const [camps, setCamps] = useState<DonationCamp[]>([]);
  const [schemes, setSchemes] = useState<InsuranceScheme[]>([]);

  const [sosModalOpen, setSosModalOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInitialTab, setAiInitialTab] = useState<"symptoms" | "report">("symptoms");
  const [aiSelectedReport, setAiSelectedReport] = useState<MedicalReport | null>(null);
  const [preselectedRxForPharmacy, setPreselectedRxForPharmacy] = useState<Prescription | null>(null);
  const [doctorSchemeFilter, setDoctorSchemeFilter] = useState<string>("All");

  const loadAll = useCallback(async (showSpinner = false) => {
    if (showSpinner) setLoading(true);
    try {
      const [
        p,
        docs,
        appts,
        rems,
        rxs,
        reps,
        drvs,
        sos,
        meds,
        ords,
        stock,
        breqs,
        cmp,
        sch,
      ] = await Promise.all([
        api.getPatient(1),
        api.getDoctors(),
        api.getAppointments(),
        api.getReminders(1),
        api.getPrescriptions(1),
        api.getReports(1),
        api.getDrivers(),
        api.getSOSAlerts(),
        api.getMedicines(),
        api.getOrders(1),
        api.getBloodStock(),
        api.getBloodRequests(),
        api.getDonationCamps(),
        api.getInsuranceSchemes(),
      ]);

      setPatient(p);
      setDoctors(docs);
      setAppointments(appts);
      setReminders(rems);
      setPrescriptions(rxs);
      setReports(reps);
      setDrivers(drvs);
      setSosAlerts(sos);
      setMedicines(meds);
      setOrders(ords);
      setBloodStock(stock);
      setBloodRequests(breqs);
      setCamps(cmp);
      setSchemes(sch);
      setError("");
    } catch (err) {
      setError(
        err instanceof Error
          ? `Unable to reach CareSync API (${err.message}). Ensure FastAPI server is running on port 8000.`
          : "Unable to connect to CareSync backend."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll(true);
  }, [loadAll]);

  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const [sos, appts, drvs] = await Promise.all([
          api.getSOSAlerts(),
          api.getAppointments(),
          api.getDrivers(),
        ]);
        setSosAlerts(sos);
        setAppointments(appts);
        setDrivers(drvs);
      } catch {
        // Silent background poll
      }
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  async function handleToggleReminder(reminderId: number) {
    const updated = await api.toggleReminder(reminderId);
    setReminders((prev) => prev.map((r) => (r.id === reminderId ? updated : r)));
  }

  async function handleBookSlot(
    doctorId: number,
    slot: SlotItem | null,
    consultationType: string,
    symptomsSummary: string
  ) {
    const todayStr = new Date().toISOString().slice(0, 10);
    await api.createAppointment({
      patient_id: patient?.id || 1,
      doctor_id: doctorId,
      slot_id: slot?.id,
      slot_date: slot?.date || todayStr,
      slot_time: slot?.time || "04:00 PM",
      consultation_type: consultationType,
      symptoms_summary: symptomsSummary,
    });
    await loadAll(false);
  }

  function handleRoleLogin(selectedRole: UserRole, identifier: string, startSahayak = false) {
    setRole(selectedRole);
    setSignedInId(identifier);
    setPatientMode(startSahayak ? "voice" : "standard");
    setSection("dashboard");
    setIsAuthenticated(true);
  }

  const activeSOSCount = sosAlerts.filter((s) => s.status !== "Resolved").length;
  const activePatientSOS =
    sosAlerts.find((s) => s.patient_id === (patient?.id || 1) && s.status !== "Resolved") || null;
  const totalBloodUnits = bloodStock.reduce((sum, s) => sum + s.units_available, 0);

  const signedInLabel =
    role === "patient"
      ? `${patient?.name || "Patient"} (${signedInId || patient?.phone || ""})`
      : role === "doctor"
      ? `Doctor (${signedInId || "KMC-84921"})`
      : `Ambulance (${signedInId || "KA-01-AG-4012"})`;

  if (!isAuthenticated) {
    return (
      <>
        {loading ? (
          <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
            <div className="text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 mx-auto animate-pulse" />
              <p className="text-base font-semibold text-[#0F172A]">
                Loading CareSync Clinical Network...
              </p>
            </div>
          </div>
        ) : (
          <RoleLoginPortal
            patient={patient}
            doctors={doctors}
            drivers={drivers}
            sosAlerts={sosAlerts}
            totalBloodUnits={totalBloodUnits}
            onLogin={handleRoleLogin}
            onOpenSOS={() => setSosModalOpen(true)}
            onOpenAI={() => {
              setAiInitialTab("symptoms");
              setAiSelectedReport(null);
              setAiOpen(true);
            }}
          />
        )}

        <SOSModal
          open={sosModalOpen}
          onClose={() => setSosModalOpen(false)}
          patient={patient}
          onSOSTriggered={() => loadAll(false)}
        />

        <AIAssistantDrawer
          open={aiOpen}
          initialTab={aiInitialTab}
          initialReport={aiSelectedReport}
          vaultReports={reports}
          onClose={() => setAiOpen(false)}
          onQuickBook={(docId, slot, sym) => handleBookSlot(docId, slot, "Video", sym)}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        role={role}
        signedInLabel={signedInLabel}
        onRoleChange={setRole}
        onLogout={() => setIsAuthenticated(false)}
        section={section}
        onSectionChange={(sec) => {
          if (sec !== "doctors") setDoctorSchemeFilter("All");
          setSection(sec);
        }}
        onOpenAI={() => {
          setAiInitialTab("symptoms");
          setAiSelectedReport(null);
          setAiOpen(true);
        }}
        onOpenSOS={() => setSosModalOpen(true)}
        activeSOSCount={activeSOSCount}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {error && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-sm font-medium text-[#DC2626]">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => loadAll(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-red-200 text-sm font-bold text-[#DC2626]"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Connection</span>
            </button>
          </div>
        )}

        {section === "dashboard" && role === "patient" && (
          <div className="space-y-6">
            {/* Prominent Dual-Mode Toggle: Standard View vs Easy Voice Mode (CareSync Sahayak) */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-3 sm:p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="text-sm font-extrabold text-[#0F172A]">
                  Choose Patient Experience Mode
                </div>
                <p className="text-xs text-[#334155]">
                  Switch anytime between full clinical dashboard or audio-guided Zero-Reading Sahayak mode.
                </p>
              </div>
              <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0] shrink-0">
                <button
                  type="button"
                  onClick={() => setPatientMode("standard")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    patientMode === "standard"
                      ? "bg-white text-[#0F172A] shadow-sm border border-[#E2E8F0]"
                      : "text-[#334155] hover:text-[#0F172A]"
                  }`}
                >
                  <LayoutDashboard className="w-4 h-4 text-[#0284C7]" />
                  <span>Standard Dashboard</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPatientMode("voice")}
                  className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-bold transition-all ${
                    patientMode === "voice"
                      ? "bg-[#0D9488] text-white shadow-sm"
                      : "text-[#334155] hover:text-[#0D9488]"
                  }`}
                >
                  <Mic className="w-4 h-4" />
                  <span>Easy Voice Mode (Sahayak)</span>
                </button>
              </div>
            </div>

            {patientMode === "voice" ? (
              <SahayakVoiceMode patient={patient} onDataChanged={() => loadAll(false)} />
            ) : (
              <PatientDashboard
                patient={patient}
                appointments={appointments.filter((a) => a.patient_id === (patient?.id || 1))}
                reminders={reminders}
                prescriptions={prescriptions}
                reports={reports}
                activePatientSOS={activePatientSOS}
                onToggleReminder={handleToggleReminder}
                onNavigate={(sec) => setSection(sec)}
                onOpenAIReport={(rep) => {
                  setAiInitialTab("report");
                  setAiSelectedReport(rep || null);
                  setAiOpen(true);
                }}
                onOpenAISymptoms={() => {
                  setAiInitialTab("symptoms");
                  setAiSelectedReport(null);
                  setAiOpen(true);
                }}
                onOpenSOS={() => setSosModalOpen(true)}
                onOrderFromPrescription={(rx) => {
                  setPreselectedRxForPharmacy(rx);
                  setSection("pharmacy");
                }}
              />
            )}
          </div>
        )}

        {section === "dashboard" && role === "doctor" && (
          <DoctorDashboard
            doctors={doctors}
            appointments={appointments}
            medicines={medicines}
            onRefresh={() => loadAll(false)}
          />
        )}

        {section === "dashboard" && role === "driver" && (
          <DriverDashboard
            drivers={drivers}
            sosAlerts={sosAlerts}
            onRefresh={() => loadAll(false)}
          />
        )}

        {section === "doctors" && (
          <DoctorDirectory
            doctors={doctors}
            initialSchemeFilter={doctorSchemeFilter}
            onBookSlot={(docId, slot, cType, sym) => handleBookSlot(docId, slot, cType, sym)}
            onOpenAISymptoms={() => {
              setAiInitialTab("symptoms");
              setAiSelectedReport(null);
              setAiOpen(true);
            }}
          />
        )}

        {section === "pharmacy" && (
          <PharmacyModule
            patient={patient}
            medicines={medicines}
            prescriptions={prescriptions}
            orders={orders}
            preselectedPrescription={preselectedRxForPharmacy}
            onOrderPlaced={() => loadAll(false)}
          />
        )}

        {section === "blood-bank" && (
          <BloodBankModule
            stock={bloodStock}
            requests={bloodRequests}
            camps={camps}
            onRefresh={() => loadAll(false)}
          />
        )}

        {section === "insurance" && (
          <InsuranceExplorer
            schemes={schemes}
            doctors={doctors}
            onFindCoveredDoctors={(schemeName) => {
              setDoctorSchemeFilter(schemeName);
              setSection("doctors");
            }}
          />
        )}
      </main>

      <button
        type="button"
        onClick={() => {
          setAiInitialTab("symptoms");
          setAiSelectedReport(null);
          setAiOpen(true);
        }}
        className="fixed bottom-5 right-5 z-40 no-print flex items-center gap-2 px-5 py-3.5 rounded-full bg-[#0D9488] hover:bg-[#0F766E] text-white shadow-lg border border-teal-400/40 text-sm font-bold transition-transform hover:scale-[1.02]"
      >
        <Sparkles className="w-4 h-4" />
        <span>CareSync AI Assistant</span>
      </button>

      <footer className="border-t border-[#E2E8F0] bg-white py-5 px-4 text-center text-sm text-[#334155] no-print">
        CareSync Telemedicine & Emergency Dispatch · Localized for Bengaluru, Karnataka (INR ₹ · ABHA · Ayushman Bharat PM-JAY)
      </footer>

      <SOSModal
        open={sosModalOpen}
        onClose={() => setSosModalOpen(false)}
        patient={patient}
        onSOSTriggered={() => loadAll(false)}
      />

      <AIAssistantDrawer
        open={aiOpen}
        initialTab={aiInitialTab}
        initialReport={aiSelectedReport}
        vaultReports={reports}
        onClose={() => setAiOpen(false)}
        onQuickBook={(docId, slot, sym) => handleBookSlot(docId, slot, "Video", sym)}
      />
    </div>
  );
}
