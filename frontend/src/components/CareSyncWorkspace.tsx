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
import { HospitalDirectory } from "@/components/HospitalDirectory";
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
  Hospital,
  InsuranceScheme,
  MedicalReport,
  MedicationReminder,
  Medicine,
  Patient,
  PharmacyOrder,
  Prescription,
  SOSAlert,
  SlotItem,
  StoredAuthSession,
  UserRole,
} from "@/lib/types";

interface CareSyncWorkspaceProps {
  initialRole: UserRole;
}

export function CareSyncWorkspace({ initialRole }: CareSyncWorkspaceProps) {
  const router = useRouter();
  const [isHydrated, setIsHydrated] = useState(false);
  const [sessionUser, setSessionUser] = useState<ActiveUserSession | null>(null);
  const [patientMode, setPatientMode] = useState<"standard" | "voice">("standard");
  const [section, setSection] = useState<AppSection>("dashboard");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const sessionUserRef = useRef<ActiveUserSession | null>(null);
  sessionUserRef.current = sessionUser;

  // Guard against out-of-order / stale polling responses reverting optimistic state
  const mutePollUntilRef = useRef<number>(0);
  const pollControllerRef = useRef<AbortController | null>(null);

  const setIfChanged = useCallback(
    <T,>(setter: React.Dispatch<React.SetStateAction<T>>, next: T) => {
      setter((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
    },
    []
  );

  const suppressStalePolls = useCallback((ms = 2500) => {
    mutePollUntilRef.current = Date.now() + ms;
    pollControllerRef.current?.abort();
  }, []);

  const [hospitals, setHospitals] = useState<Hospital[]>([]);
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

  const loadAll = useCallback(
    async (isInitialLoad = false, userOverride?: ActiveUserSession | null) => {
      const currentUser = userOverride ?? sessionUserRef.current;
      if (!currentUser) return;
      if (isInitialLoad) setLoading(true);
      try {
        const [hosps, docs, sos, meds, stock, breqs, cmp, sch] = await Promise.all([
          api.getHospitals(),
          api.getDoctors(),
          api.getActiveSOSAlerts(),
          api.getMedicines(),
          api.getBloodStock(),
          api.getBloodRequests(),
          api.getDonationCamps(),
          api.getInsuranceSchemes(),
        ]);

        setIfChanged(setHospitals, hosps);
        if (isInitialLoad || Date.now() >= mutePollUntilRef.current) {
          setIfChanged(setDoctors, docs);
          if (currentUser.role !== "driver") {
            setIfChanged(setSosAlerts, sos);
          }
        }
        setIfChanged(setMedicines, meds);
        setIfChanged(setBloodStock, stock);
        setIfChanged(setBloodRequests, breqs);
        setIfChanged(setCamps, cmp);
        setIfChanged(setSchemes, sch);

        if (currentUser.role === "patient") {
          const [pts, appts, rems, rxs, reps, ords] = await Promise.all([
            api.getPatients(),
            api.getAppointments({ patient_id: currentUser.id }),
            api.getReminders(currentUser.id),
            api.getPrescriptions(currentUser.id),
            api.getReports(currentUser.id),
            api.getOrders(currentUser.id),
          ]);
          setIfChanged(setPatients, pts);
          if (isInitialLoad || Date.now() >= mutePollUntilRef.current) {
            setIfChanged(setAppointments, appts);
          }
          setIfChanged(setReminders, rems);
          setIfChanged(setPrescriptions, rxs);
          setIfChanged(setReports, reps);
          setIfChanged(setOrders, ords);
        } else if (currentUser.role === "doctor") {
          const appts = await api.getAppointments({ doctor_id: currentUser.id });
          if (isInitialLoad || Date.now() >= mutePollUntilRef.current) {
            setIfChanged(setAppointments, appts);
          }
        } else if (currentUser.role === "driver") {
          const [drvs, activeSos] = await Promise.all([
            api.getDrivers(),
            api.getActiveSOSAlerts(currentUser.id),
          ]);
          setIfChanged(setDrivers, drvs);
          if (isInitialLoad || Date.now() >= mutePollUntilRef.current) {
            setIfChanged(setSosAlerts, activeSos);
          }
        }

        setError("");
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        setError(
          err instanceof Error
            ? `Unable to reach CareSync API (${err.message}). Please check your connection and retry.`
            : "Unable to connect to CareSync backend."
        );
      } finally {
        if (isInitialLoad) setLoading(false);
      }
    },
    [setIfChanged]
  );

  // Hydrate per-tab sessionStorage BEFORE deciding whether to redirect
  useEffect(() => {
    let validUser: ActiveUserSession | null = null;
    if (typeof window !== "undefined") {
      try {
        const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as StoredAuthSession;
          if (parsed?.user && parsed.user.role === initialRole) {
            validUser = parsed.user;
          }
        }
      } catch {
        // Ignore malformed sessionStorage
      }
    }

    if (!validUser) {
      setIsHydrated(true);
      router.replace("/login");
      return;
    }

    setSessionUser(validUser);
    setIsHydrated(true);
    loadAll(true, validUser);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRole]);

  // Sequential setTimeout polling with AbortController (zero overlapping fetches, zero UI flicker)
  useEffect(() => {
    if (!isHydrated || !sessionUser) return;
    const uid = sessionUser.id;
    const userRole = sessionUser.role;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;

    const poll = async () => {
      if (cancelled) return;
      if (Date.now() < mutePollUntilRef.current) {
        timerId = setTimeout(poll, 1000);
        return;
      }

      const controller = new AbortController();
      pollControllerRef.current = controller;
      const { signal } = controller;

      try {
        const [hosps, docs] = await Promise.all([
          api.getHospitals(undefined, signal),
          api.getDoctors(undefined, signal),
        ]);
        if (cancelled || signal.aborted) return;

        setIfChanged(setHospitals, hosps);
        if (Date.now() >= mutePollUntilRef.current) {
          setIfChanged(setDoctors, docs);
        }

        if (userRole === "patient") {
          const [appts, rxs, rems, reps, sos] = await Promise.all([
            api.getAppointments({ patient_id: uid }, signal),
            api.getPrescriptions(uid, signal),
            api.getReminders(uid, signal),
            api.getReports(uid, signal),
            api.getActiveSOSAlerts(undefined, signal),
          ]);
          if (cancelled || signal.aborted) return;
          if (Date.now() >= mutePollUntilRef.current) {
            setIfChanged(setAppointments, appts);
            setIfChanged(setSosAlerts, sos);
          }
          setIfChanged(setPrescriptions, rxs);
          setIfChanged(setReminders, rems);
          setIfChanged(setReports, reps);
        } else if (userRole === "doctor") {
          const [appts, sos] = await Promise.all([
            api.getAppointments({ doctor_id: uid }, signal),
            api.getActiveSOSAlerts(undefined, signal),
          ]);
          if (cancelled || signal.aborted) return;
          if (Date.now() >= mutePollUntilRef.current) {
            setIfChanged(setAppointments, appts);
            setIfChanged(setSosAlerts, sos);
          }
        } else if (userRole === "driver") {
          const [drvs, activeSos] = await Promise.all([
            api.getDrivers(signal),
            api.getActiveSOSAlerts(uid, signal),
          ]);
          if (cancelled || signal.aborted) return;
          setIfChanged(setDrivers, drvs);
          if (Date.now() >= mutePollUntilRef.current) {
            setIfChanged(setSosAlerts, activeSos);
          }
        }
      } catch (err) {
        if ((err as Error)?.name === "AbortError") return;
        // Silent background sync error; keep existing data visible without flickering
      } finally {
        if (pollControllerRef.current === controller) {
          pollControllerRef.current = null;
        }
        if (!cancelled) {
          timerId = setTimeout(poll, 3000);
        }
      }
    };

    timerId = setTimeout(poll, 3000);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      pollControllerRef.current?.abort();
    };
  }, [isHydrated, sessionUser, setIfChanged]);

  function handleLogout() {
    if (typeof window !== "undefined") {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    }
    router.push("/login");
  }

  async function handleToggleReminder(reminderId: number) {
    const updated = await api.toggleReminder(reminderId);
    setReminders((prev) => prev.map((r) => (r.id === reminderId ? updated : r)));
  }

  function handleAppointmentUpdated(updatedAppt: Appointment) {
    suppressStalePolls(2500);
    setAppointments((prev) => {
      const exists = prev.some((a) => a.id === updatedAppt.id);
      return exists
        ? prev.map((a) => (a.id === updatedAppt.id ? updatedAppt : a))
        : [updatedAppt, ...prev];
    });
  }

  function handleSOSTriggered(alert: SOSAlert) {
    suppressStalePolls(2500);
    setSosAlerts((prev) => [alert, ...prev.filter((s) => s.id !== alert.id)]);
  }

  function handleSOSUpdated(updatedSOS: SOSAlert) {
    suppressStalePolls(2500);
    setSosAlerts((prev) => {
      if (updatedSOS.status.toLowerCase() === "resolved") {
        return prev.filter((s) => s.id !== updatedSOS.id);
      }
      const exists = prev.some((s) => s.id === updatedSOS.id);
      return exists
        ? prev.map((s) => (s.id === updatedSOS.id ? updatedSOS : s))
        : [updatedSOS, ...prev];
    });
  }

  async function handleBookSlot(
    doctorId: number,
    slot: SlotItem | null,
    consultationType: string,
    symptomsSummary: string,
    hospitalId?: number,
    preferredLanguage?: string,
    specialistRequired?: string
  ) {
    if (!sessionUser || sessionUser.role !== "patient") {
      throw new Error("Please log in as a Patient to book a consultation.");
    }
    const todayStr = new Date().toISOString().slice(0, 10);
    const created = await api.createAppointment({
      patient_id: sessionUser.id,
      doctor_id: doctorId,
      hospital_id: hospitalId,
      slot_id: slot?.id,
      slot_date: slot?.date || todayStr,
      slot_time: slot?.time || "04:00 PM",
      consultation_type: consultationType,
      preferred_language:
        preferredLanguage && preferredLanguage !== "Any Language"
          ? preferredLanguage
          : (sessionUser.profile as Patient)?.preferred_language || "English",
      specialist_required:
        specialistRequired && specialistRequired !== "All Specialists"
          ? specialistRequired
          : undefined,
      symptoms_summary: symptomsSummary,
    });
    suppressStalePolls(2500);
    setAppointments((prev) => [created, ...prev.filter((a) => a.id !== created.id)]);
    if (slot?.id) {
      setDoctors((prev) =>
        prev.map((d) =>
          d.id === doctorId
            ? {
                ...d,
                slots: d.slots.map((s) =>
                  s.id === slot.id ? { ...s, is_booked: true } : s
                ),
              }
            : d
        )
      );
    }
  }

  function openDataManager(tab: "reset" | "add" = "reset", formRole: UserRole = initialRole) {
    setDataModalTab(tab);
    setDataModalRole(formRole);
    setDataModalOpen(true);
  }

  if (!isHydrated || !sessionUser) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 mx-auto animate-pulse" />
          <p className="text-base font-semibold text-[#0F172A]">
            {!isHydrated ? "Restoring CareSync Session..." : "Redirecting to CareSync Login..."}
          </p>
        </div>
      </div>
    );
  }

  const role = sessionUser.role;

  // Strictly match ONLY the logged-in user (never fall back to patients[0] / doctors[0] / drivers[0])
  const activePatient: Patient | null =
    role === "patient"
      ? patients.find((p) => p.id === sessionUser.id) || (sessionUser.profile as Patient)
      : null;

  const activeDoctor: Doctor | null =
    role === "doctor"
      ? doctors.find((d) => d.id === sessionUser.id) || (sessionUser.profile as Doctor)
      : null;

  const activeDriver: AmbulanceDriver | null =
    role === "driver"
      ? drivers.find((d) => d.id === sessionUser.id) || (sessionUser.profile as AmbulanceDriver)
      : null;

  const activeSOSCount = sosAlerts.filter((s) => s.status.toLowerCase() !== "resolved").length;
  const activePatientSOS = activePatient
    ? sosAlerts.find(
        (s) => s.patient_id === activePatient.id && s.status.toLowerCase() !== "resolved"
      ) || null
    : null;

  const roleTitle =
    role === "patient" ? "Patient" : role === "doctor" ? "Doctor" : "Ambulance";
  const signedInLabel = `${sessionUser.name} • ${roleTitle}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A]">
      <Navbar
        role={role}
        signedInLabel={signedInLabel}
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
                    patients={activePatient ? [activePatient] : []}
                    onSelectPatient={() => {}}
                    appointments={appointments}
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
                doctors={activeDoctor ? [activeDoctor] : []}
                selectedDoctorId={sessionUser.id}
                onSelectDoctor={() => {}}
                appointments={appointments}
                medicines={medicines}
                onRefresh={() => loadAll(false)}
                onAppointmentUpdated={handleAppointmentUpdated}
                onJoinVideoCall={(appt) => setVideoCallAppt(appt)}
                onOpenDataManager={(tab, formRole) => openDataManager(tab, formRole)}
              />
            )}

            {section === "dashboard" && role === "driver" && (
              <DriverDashboard
                drivers={activeDriver ? [activeDriver] : []}
                selectedDriverId={sessionUser.id}
                onSelectDriver={() => {}}
                sosAlerts={sosAlerts}
                onRefresh={() => loadAll(false)}
                onSOSUpdated={handleSOSUpdated}
                onOpenDataManager={(tab, formRole) => openDataManager(tab, formRole)}
              />
            )}

            {section === "hospitals" && (
              <HospitalDirectory
                hospitals={hospitals}
                defaultLanguage={(activePatient?.preferred_language as string) || "Any Language"}
                onBookSlot={(docId, hospId, slot, cType, sym, prefLang, specReq) =>
                  handleBookSlot(docId, slot, cType, sym, hospId, prefLang, specReq)
                }
                onOpenAISymptoms={() => {
                  setAiInitialTab("symptoms");
                  setAiSelectedReport(null);
                  setAiOpen(true);
                }}
              />
            )}

            {section === "doctors" && (
              <DoctorDirectory
                doctors={doctors}
                initialSchemeFilter={doctorSchemeFilter}
                onBookSlot={(docId, slot, cType, sym, prefLang, specReq) =>
                  handleBookSlot(docId, slot, cType, sym, undefined, prefLang, specReq)
                }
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
        onSOSTriggered={handleSOSTriggered}
      />

      <AIAssistantDrawer
        open={aiOpen}
        patientId={activePatient?.id ?? null}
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
        hospitals={hospitals}
        onClose={() => setDataModalOpen(false)}
        onDataReset={async () => {
          if (typeof window !== "undefined") {
            sessionStorage.removeItem(AUTH_STORAGE_KEY);
          }
          setDataModalOpen(false);
          router.replace("/login");
        }}
        onPatientCreated={async () => {
          await loadAll(false);
        }}
        onDoctorCreated={async () => {
          await loadAll(false);
        }}
        onDriverCreated={async () => {
          await loadAll(false);
        }}
      />
    </div>
  );
}
