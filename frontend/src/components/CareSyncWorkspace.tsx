"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, LayoutDashboard, Mic, RefreshCw, Sparkles } from "lucide-react";
import { AIAssistantDrawer } from "@/components/AIAssistantDrawer";
import { BloodBankModule } from "@/components/BloodBankModule";
import { DataManagerModal } from "@/components/DataManagerModal";
import { DoctorDashboard } from "@/components/DoctorDashboard";
import { DoctorDirectory } from "@/components/DoctorDirectory";
import { DriverDashboard } from "@/components/DriverDashboard";
import { InsuranceExplorer } from "@/components/InsuranceExplorer";
import { LiveVideoCallModal } from "@/components/LiveVideoCallModal";
import { Navbar } from "@/components/Navbar";
import { PatientDashboard } from "@/components/PatientDashboard";
import { PharmacyModule } from "@/components/PharmacyModule";
import { SahayakVoiceMode } from "@/components/SahayakVoiceMode";
import { SOSModal } from "@/components/SOSModal";
import { api } from "@/lib/api";
import {
  ActiveUserSession,
  AmbulanceDriver,
  AppSection,
  Appointment,
  AUTH_STORAGE_KEY,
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

interface CareSyncWorkspaceProps {
  initialRole: UserRole;
}

export function CareSyncWorkspace({ initialRole }: CareSyncWorkspaceProps) {
  const router = useRouter();
  const [isHydrated, setIsHydrated] = useState(false);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [sessionUser, setSessionUser] = useState<ActiveUserSession | null>(null);
  const [patientMode, setPatientMode] = useState<"standard" | "voice">("standard");
  const [section, setSection] = useState<AppSection>("dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activePatientId, setActivePatientId] = useState<number | null>(null);
  const [activeDoctorId, setActiveDoctorId] = useState<number | null>(null);
  const [activeDriverId, setActiveDriverId] = useState<number | null>(null);

  const activePatientIdRef = useRef<number | null>(null);
  const activeDoctorIdRef = useRef<number | null>(null);
  const activeDriverIdRef = useRef<number | null>(null);
  const sessionUserRef = useRef<ActiveUserSession | null>(null);

  activePatientIdRef.current = activePatientId;
  activeDoctorIdRef.current = activeDoctorId;
  activeDriverIdRef.current = activeDriverId;
  sessionUserRef.current = sessionUser;

  const [patients, setPatients] = useState<Patient[]>([]);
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
  const [videoCallAppt, setVideoCallAppt] = useState<Appointment | null>(null);

  const [dataModalOpen, setDataModalOpen] = useState(false);
  const [dataModalTab, setDataModalTab] = useState<"reset" | "add">("reset");
  const [dataModalRole, setDataModalRole] = useState<UserRole>(initialRole);

  const ensureSessionUserSynced = useCallback(
    async (
      stored: ActiveUserSession | null,
      pts: Patient[],
      docs: Doctor[],
      drvs: AmbulanceDriver[]
    ): Promise<{ pid: number | null; did: number | null; drvId: number | null }> => {
      if (!stored) {
        return {
          pid: pts[0]?.id ?? null,
          did: docs[0]?.id ?? null,
          drvId: drvs[0]?.id ?? null,
        };
      }

      if (stored.role === "patient") {
        const found = pts.find((p) => p.id === stored.id || p.name.toLowerCase() === stored.name.toLowerCase());
        if (found) return { pid: found.id, did: docs[0]?.id ?? null, drvId: drvs[0]?.id ?? null };
        const pProf = stored.profile as Patient;
        const synced = await api.enterRole({
          name: stored.name,
          role: "patient",
          age: pProf?.age,
          gender: pProf?.gender,
          blood_group: pProf?.blood_group,
          phone: pProf?.phone,
          allergies: pProf?.allergies,
          chronic_conditions: pProf?.chronic_conditions,
          preferred_language: pProf?.preferred_language,
          insurance_scheme: pProf?.insurance_scheme,
        });
        const nextSession: ActiveUserSession = {
          id: synced.id,
          name: synced.name,
          role: "patient",
          profile: synced.profile,
        };
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
        setSessionUser(nextSession);
        return { pid: synced.id, did: docs[0]?.id ?? null, drvId: drvs[0]?.id ?? null };
      }

      if (stored.role === "doctor") {
        const found = docs.find((d) => d.id === stored.id || d.name.toLowerCase() === stored.name.toLowerCase());
        if (found) return { pid: pts[0]?.id ?? null, did: found.id, drvId: drvs[0]?.id ?? null };
        const dProf = stored.profile as Doctor;
        const synced = await api.enterRole({
          name: stored.name,
          role: "doctor",
          specialty: dProf?.specialty,
          registration_number: dProf?.registration_number,
          hospital_name: dProf?.hospital_name,
          city: dProf?.locality,
          languages: dProf?.languages,
          consultation_fee_inr: dProf?.consultation_fee_inr,
          accepted_schemes: dProf?.accepted_schemes,
        });
        const nextSession: ActiveUserSession = {
          id: synced.id,
          name: synced.name,
          role: "doctor",
          profile: synced.profile,
        };
        localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
        setSessionUser(nextSession);
        return { pid: pts[0]?.id ?? null, did: synced.id, drvId: drvs[0]?.id ?? null };
      }

      const found = drvs.find((drv) => drv.id === stored.id || drv.name.toLowerCase() === stored.name.toLowerCase());
      if (found) return { pid: pts[0]?.id ?? null, did: docs[0]?.id ?? null, drvId: found.id };
      const drvProf = stored.profile as AmbulanceDriver;
      const synced = await api.enterRole({
        name: stored.name,
        role: "driver",
        phone: drvProf?.phone,
        vehicle_number: drvProf?.vehicle_number,
        ambulance_type: drvProf?.ambulance_type,
        base_location: drvProf?.base_location,
      });
      const nextSession: ActiveUserSession = {
        id: synced.id,
        name: synced.name,
        role: "driver",
        profile: synced.profile,
      };
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(nextSession));
      setSessionUser(nextSession);
      return { pid: pts[0]?.id ?? null, did: docs[0]?.id ?? null, drvId: synced.id };
    },
    []
  );

  const loadAll = useCallback(
    async (
      showSpinner = false,
      overridePid?: number | null,
      overrideDid?: number | null,
      overrideDrvId?: number | null,
      storedSessionOverride?: ActiveUserSession | null
    ) => {
      if (showSpinner) setLoading(true);
      try {
        const [pts, docs, appts, drvs, sos, meds, stock, breqs, cmp, sch] = await Promise.all([
          api.getPatients(),
          api.getDoctors(),
          api.getAppointments(),
          api.getDrivers(),
          api.getSOSAlerts(),
          api.getMedicines(),
          api.getBloodStock(),
          api.getBloodRequests(),
          api.getDonationCamps(),
          api.getInsuranceSchemes(),
        ]);

        let resolvedPts = pts;
        let resolvedDocs = docs;
        let resolvedDrvs = drvs;
        let targetPid =
          overridePid !== undefined ? overridePid : activePatientIdRef.current;
        let targetDid =
          overrideDid !== undefined ? overrideDid : activeDoctorIdRef.current;
        let targetDrvId =
          overrideDrvId !== undefined ? overrideDrvId : activeDriverIdRef.current;

        const stored =
          storedSessionOverride !== undefined ? storedSessionOverride : sessionUserRef.current;

        if (stored && overridePid === undefined && overrideDid === undefined && overrideDrvId === undefined) {
          const syncedIds = await ensureSessionUserSynced(stored, pts, docs, drvs);
          if (stored.role === "patient" && syncedIds.pid && !pts.some((p) => p.id === syncedIds.pid)) {
            resolvedPts = await api.getPatients();
          }
          if (stored.role === "doctor" && syncedIds.did && !docs.some((d) => d.id === syncedIds.did)) {
            resolvedDocs = await api.getDoctors();
          }
          if (stored.role === "driver" && syncedIds.drvId && !drvs.some((drv) => drv.id === syncedIds.drvId)) {
            resolvedDrvs = await api.getDrivers();
          }
          if (stored.role === "patient") targetPid = syncedIds.pid;
          if (stored.role === "doctor") targetDid = syncedIds.did;
          if (stored.role === "driver") targetDrvId = syncedIds.drvId;
        }

        targetPid =
          targetPid !== null && resolvedPts.some((p) => p.id === targetPid)
            ? targetPid
            : resolvedPts[0]?.id ?? null;
        targetDid =
          targetDid !== null && resolvedDocs.some((d) => d.id === targetDid)
            ? targetDid
            : resolvedDocs[0]?.id ?? null;
        targetDrvId =
          targetDrvId !== null && resolvedDrvs.some((d) => d.id === targetDrvId)
            ? targetDrvId
            : resolvedDrvs[0]?.id ?? null;

        setPatients(resolvedPts);
        setDoctors(resolvedDocs);
        setAppointments(appts);
        setDrivers(resolvedDrvs);
        setSosAlerts(sos);
        setMedicines(meds);
        setBloodStock(stock);
        setBloodRequests(breqs);
        setCamps(cmp);
        setSchemes(sch);

        setActivePatientId(targetPid);
        setActiveDoctorId(targetDid);
        setActiveDriverId(targetDrvId);

        if (targetPid !== null) {
          const [rems, rxs, reps, ords] = await Promise.all([
            api.getReminders(targetPid),
            api.getPrescriptions(targetPid),
            api.getReports(targetPid),
            api.getOrders(targetPid),
          ]);
          setReminders(rems);
          setPrescriptions(rxs);
          setReports(reps);
          setOrders(ords);
        } else {
          setReminders([]);
          setPrescriptions([]);
          setReports([]);
          setOrders([]);
        }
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
    },
    [ensureSessionUserSynced]
  );

  // Hydrate active session from localStorage FIRST before loading/redirecting
  useEffect(() => {
    let parsed: ActiveUserSession | null = null;
    if (typeof window !== "undefined") {
      try {
        const raw =
          localStorage.getItem(AUTH_STORAGE_KEY) ||
          localStorage.getItem("caresync_active_user");
        if (raw) {
          parsed = JSON.parse(raw) as ActiveUserSession;
          setSessionUser(parsed);
          if (parsed.role === "patient") setActivePatientId(parsed.id);
          if (parsed.role === "doctor") setActiveDoctorId(parsed.id);
          if (parsed.role === "driver") setActiveDriverId(parsed.id);
        }
      } catch {
        // Ignore malformed localStorage
      }
    }
    setIsHydrated(true);
    loadAll(
      true,
      parsed?.role === "patient" ? parsed.id : undefined,
      parsed?.role === "doctor" ? parsed.id : undefined,
      parsed?.role === "driver" ? parsed.id : undefined,
      parsed
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cross-device real-time sync: poll every 3 seconds across all dashboards
  useEffect(() => {
    if (!isHydrated) return;
    const interval = setInterval(async () => {
      try {
        const pid = activePatientIdRef.current;
        const [docs, pts, drvs, appts, sos] = await Promise.all([
          api.getDoctors(),
          api.getPatients(),
          api.getDrivers(),
          api.getAppointments(),
          api.getSOSAlerts(),
        ]);
        setDoctors(docs);
        setPatients(pts);
        setDrivers(drvs);
        setAppointments(appts);
        setSosAlerts(sos);

        if (pid !== null) {
          const [rxs, rems, reps] = await Promise.all([
            api.getPrescriptions(pid),
            api.getReminders(pid),
            api.getReports(pid),
          ]);
          setPrescriptions(rxs);
          setReminders(rems);
          setReports(reps);
        }
      } catch {
        // Silent 3s background sync
      }
    }, 3000);
    return () => clearInterval(interval);
  }, [isHydrated]);

  function handleRoleSwitch(nextRole: UserRole) {
    setRole(nextRole);
    setSection("dashboard");
    const route = nextRole === "patient" ? "/patient" : nextRole === "doctor" ? "/doctor" : "/ambulance";
    router.push(route);
  }

  function handleLogout() {
    if (typeof window !== "undefined") {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      localStorage.removeItem("caresync_active_user");
    }
    router.push("/login");
  }

  async function handleSelectPatient(patientId: number) {
    setActivePatientId(patientId);
    await loadAll(false, patientId);
  }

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
    if (!activePatientId) {
      throw new Error("Please add a Patient profile first via 'Manage / Reset Data' or '/login'.");
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    await api.createAppointment({
      patient_id: activePatientId,
      doctor_id: doctorId,
      slot_id: slot?.id,
      slot_date: slot?.date || todayStr,
      slot_time: slot?.time || "04:00 PM",
      consultation_type: consultationType,
      symptoms_summary: symptomsSummary,
    });
    await loadAll(false);
  }

  function openDataManager(tab: "reset" | "add" = "reset", formRole: UserRole = role) {
    setDataModalTab(tab);
    setDataModalRole(formRole);
    setDataModalOpen(true);
  }

  if (!isHydrated) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 mx-auto animate-pulse" />
          <p className="text-base font-semibold text-[#0F172A]">Restoring CareSync Session...</p>
        </div>
      </div>
    );
  }

  const activePatient = patients.find((p) => p.id === activePatientId) || patients[0] || null;
  const activeDoctor = doctors.find((d) => d.id === activeDoctorId) || doctors[0] || null;
  const activeDriver = drivers.find((d) => d.id === activeDriverId) || drivers[0] || null;

  const activeSOSCount = sosAlerts.filter((s) => s.status !== "Resolved").length;
  const activePatientSOS = activePatient
    ? sosAlerts.find((s) => s.patient_id === activePatient.id && s.status !== "Resolved") || null
    : null;

  const roleTitle =
    role === "patient" ? "Patient" : role === "doctor" ? "Doctor" : "Ambulance";
  const displayName =
    sessionUser && sessionUser.role === role
      ? sessionUser.name
      : role === "patient"
      ? activePatient?.name || "Guest"
      : role === "doctor"
      ? activeDoctor?.name || "Doctor"
      : activeDriver?.name || "Ambulance";
  const signedInLabel = `${displayName} • ${roleTitle}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        role={role}
        signedInLabel={signedInLabel}
        onRoleChange={handleRoleSwitch}
        onLogout={handleLogout}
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
        onOpenDataManager={() => openDataManager("reset", role)}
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

        {loading ? (
          <div className="space-y-4">
            <div className="h-36 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="h-64 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
              <div className="h-64 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {section === "dashboard" && role === "patient" && (
              <div className="space-y-6">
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
                  <SahayakVoiceMode
                    patient={activePatient}
                    onDataChanged={() => loadAll(false)}
                  />
                ) : (
                  <PatientDashboard
                    patient={activePatient}
                    patients={patients}
                    onSelectPatient={handleSelectPatient}
                    appointments={
                      activePatient
                        ? appointments.filter((a) => a.patient_id === activePatient.id)
                        : []
                    }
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
                    onJoinVideoCall={(appt) => setVideoCallAppt(appt)}
                    onOpenDataManager={(tab, formRole) => openDataManager(tab, formRole)}
                  />
                )}
              </div>
            )}

            {section === "dashboard" && role === "doctor" && (
              <DoctorDashboard
                doctors={doctors}
                selectedDoctorId={activeDoctorId}
                onSelectDoctor={setActiveDoctorId}
                appointments={appointments}
                medicines={medicines}
                onRefresh={() => loadAll(false)}
                onJoinVideoCall={(appt) => setVideoCallAppt(appt)}
                onOpenDataManager={(tab, formRole) => openDataManager(tab, formRole)}
              />
            )}

            {section === "dashboard" && role === "driver" && (
              <DriverDashboard
                drivers={drivers}
                selectedDriverId={activeDriverId}
                onSelectDriver={setActiveDriverId}
                sosAlerts={sosAlerts}
                onRefresh={() => loadAll(false)}
                onOpenDataManager={(tab, formRole) => openDataManager(tab, formRole)}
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
                onOpenDataManager={() => openDataManager("add", "doctor")}
              />
            )}

            {section === "pharmacy" && (
              <PharmacyModule
                patient={activePatient}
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
          </>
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
        patient={activePatient}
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

      <LiveVideoCallModal
        open={Boolean(videoCallAppt)}
        appointment={videoCallAppt}
        participantRole={role === "doctor" ? "doctor" : "patient"}
        onClose={() => setVideoCallAppt(null)}
      />

      <DataManagerModal
        open={dataModalOpen}
        initialTab={dataModalTab}
        initialFormRole={dataModalRole}
        onClose={() => setDataModalOpen(false)}
        onDataReset={() => {
          localStorage.removeItem(AUTH_STORAGE_KEY);
          setSessionUser(null);
          return loadAll(false, null, null, null, null);
        }}
        onPatientCreated={async (p) => {
          const s: ActiveUserSession = { id: p.id, name: p.name, role: "patient", profile: p };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setSessionUser(s);
          setActivePatientId(p.id);
          await loadAll(false, p.id, undefined, undefined, s);
        }}
        onDoctorCreated={async (d) => {
          const s: ActiveUserSession = { id: d.id, name: d.name, role: "doctor", profile: d };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setSessionUser(s);
          setActiveDoctorId(d.id);
          await loadAll(false, undefined, d.id, undefined, s);
        }}
        onDriverCreated={async (drv) => {
          const s: ActiveUserSession = { id: drv.id, name: drv.name, role: "driver", profile: drv };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setSessionUser(s);
          setActiveDriverId(drv.id);
          await loadAll(false, undefined, undefined, drv.id, s);
        }}
      />
    </div>
  );
}
