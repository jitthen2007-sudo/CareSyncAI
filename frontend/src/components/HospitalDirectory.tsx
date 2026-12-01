"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  Languages,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Video,
} from "lucide-react";
import { api } from "@/lib/api";
import { Doctor, Hospital, SlotItem } from "@/lib/types";

const SPECIALIST_OPTIONS = [
  "All Specialists",
  "General Physician",
  "Cardiologist",
  "Neurologist",
  "Dermatologist",
  "Pediatrician",
  "Orthopedic",
  "ENT Specialist",
  "Gynecologist",
];

const LANGUAGE_OPTIONS = ["Any Language", "English", "Kannada", "Tamil", "Hindi"];

interface HospitalDirectoryProps {
  hospitals: Hospital[];
  defaultLanguage?: string;
  onBookSlot: (
    doctorId: number,
    hospitalId: number,
    slot: SlotItem,
    consultationType: string,
    symptomsSummary: string,
    preferredLanguage: string,
    specialistRequired: string
  ) => Promise<void>;
  onOpenAISymptoms: () => void;
}

export function HospitalDirectory({
  hospitals,
  defaultLanguage = "Any Language",
  onBookSlot,
  onOpenAISymptoms,
}: HospitalDirectoryProps) {
  const [typeFilter, setTypeFilter] = useState<"All" | "Government" | "Private">("All");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [search, setSearch] = useState("");

  const [selectedHospital, setSelectedHospital] = useState<Hospital | null>(null);
  const [hospitalDoctors, setHospitalDoctors] = useState<Doctor[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(false);

  // Specialist & Language Preference Filters
  const [specialistPref, setSpecialistPref] = useState<string>("All Specialists");
  const [languagePref, setLanguagePref] = useState<string>(
    LANGUAGE_OPTIONS.includes(defaultLanguage) ? defaultLanguage : "Any Language"
  );

  // Booking modal state
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [consultType, setConsultType] = useState<"Video" | "In-Clinic">("Video");
  const [bookingLang, setBookingLang] = useState<string>("English");
  const [symptoms, setSymptoms] = useState("");
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingMsg, setBookingMsg] = useState("");
  const [bookingErr, setBookingErr] = useState("");

  async function openHospital(hosp: Hospital) {
    setSelectedHospital(hosp);
    setBookingMsg("");
    setBookingErr("");
    if (hosp.status !== "Available") {
      setHospitalDoctors([]);
      return;
    }
    setLoadingDocs(true);
    try {
      const docs = await api.getHospitalDoctors(hosp.id);
      setHospitalDoctors(docs);
    } finally {
      setLoadingDocs(false);
    }
  }

  // Keep selected hospital's doctors refreshed via sequential setTimeout + AbortController + diff check
  useEffect(() => {
    if (!selectedHospital || selectedHospital.status !== "Available") return;
    let cancelled = false;
    let timerId: ReturnType<typeof setTimeout> | null = null;
    let controller: AbortController | null = null;
    const hospId = selectedHospital.id;

    const pollDoctors = async () => {
      if (cancelled) return;
      controller = new AbortController();
      try {
        const docs = await api.getHospitalDoctors(hospId, controller.signal);
        if (!cancelled) {
          setHospitalDoctors((prev) =>
            JSON.stringify(prev) === JSON.stringify(docs) ? prev : docs
          );
        }
      } catch {
        // Ignore abort / transient background poll failures
      } finally {
        if (!cancelled) {
          timerId = setTimeout(pollDoctors, 3000);
        }
      }
    };

    timerId = setTimeout(pollDoctors, 3000);
    return () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      controller?.abort();
    };
  }, [selectedHospital]);

  const filteredHospitals = useMemo(() => {
    return hospitals.filter((h) => {
      if (typeFilter !== "All" && h.hospital_type !== typeFilter) return false;
      if (availableOnly && h.status !== "Available") return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${h.name} ${h.area} ${h.specialties.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [hospitals, typeFilter, availableOnly, search]);

  const exactMatchingDoctors = useMemo(() => {
    return hospitalDoctors.filter((doc) => {
      if (
        specialistPref !== "All Specialists" &&
        doc.specialty.toLowerCase() !== specialistPref.toLowerCase()
      ) {
        return false;
      }
      if (
        languagePref !== "Any Language" &&
        !(doc.languages || []).some((l) => l.toLowerCase() === languagePref.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [hospitalDoctors, specialistPref, languagePref]);

  const noExactMatchFallback =
    hospitalDoctors.length > 0 && exactMatchingDoctors.length === 0;
  const displayedDoctors = noExactMatchFallback ? hospitalDoctors : exactMatchingDoctors;

  async function confirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!bookingDoctor || !selectedSlot || !selectedHospital) return;
    setBookingBusy(true);
    setBookingErr("");
    try {
      const chosenLang =
        bookingLang && bookingLang !== "Any Language"
          ? bookingLang
          : languagePref !== "Any Language"
          ? languagePref
          : "English";
      const chosenSpecialist =
        specialistPref !== "All Specialists" ? specialistPref : bookingDoctor.specialty;
      await onBookSlot(
        bookingDoctor.id,
        selectedHospital.id,
        selectedSlot,
        consultType,
        symptoms.trim() || `Consultation at ${selectedHospital.name}`,
        chosenLang,
        chosenSpecialist
      );
      setBookingMsg(
        `Slot booked with ${bookingDoctor.name} (${chosenLang}) at ${selectedHospital.name} (${selectedSlot.date} · ${selectedSlot.time}) — awaiting doctor acceptance!`
      );
      setBookingDoctor(null);
      setSelectedSlot(null);
      setSymptoms("");
      const updated = await api.getHospitalDoctors(selectedHospital.id);
      setHospitalDoctors(updated);
    } catch (err) {
      setBookingErr(
        err instanceof Error ? err.message : "Failed to book slot. It may have just been taken."
      );
    } finally {
      setBookingBusy(false);
    }
  }

  // Selected Hospital Detail View (Available -> Doctors Inside | Unavailable -> Apology + Smart Referral)
  if (selectedHospital) {
    const recommendedHosp = selectedHospital.recommended_hospital_id
      ? hospitals.find((h) => h.id === selectedHospital.recommended_hospital_id) || null
      : null;

    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedHospital(null)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] hover:bg-[#F8FAFC] text-sm font-bold text-[#0F172A]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All Hospitals</span>
          </button>
        </div>

        {/* Hospital Header Card */}
        <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-3 py-0.5 rounded-full text-xs font-bold ${
                    selectedHospital.hospital_type === "Government"
                      ? "bg-teal-50 text-[#0D9488] border border-teal-200"
                      : "bg-sky-50 text-[#0284C7] border border-sky-200"
                  }`}
                >
                  {selectedHospital.hospital_type} Hospital
                </span>
                <span
                  className={`px-3 py-0.5 rounded-full text-xs font-bold ${
                    selectedHospital.status === "Available"
                      ? "bg-emerald-50 text-[#10B981] border border-emerald-200"
                      : "bg-red-50 text-[#DC2626] border border-red-200"
                  }`}
                >
                  {selectedHospital.status === "Available"
                    ? "● Available Now"
                    : "● Currently Unavailable"}
                </span>
              </div>
              <h1 className="text-2xl font-extrabold text-[#0F172A]">{selectedHospital.name}</h1>
              <p className="text-sm text-[#334155] flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#0D9488]" />
                <span>{selectedHospital.address}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {selectedHospital.accepted_schemes.map((sc) => (
              <span
                key={sc}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-[#0D9488]" />
                {sc}
              </span>
            ))}
          </div>
        </section>

        {selectedHospital.status !== "Available" ? (
          /* UNAVAILABLE HOSPITAL: APOLOGY BOX + SMART REFERRAL */
          <div className="space-y-5">
            <div className="rounded-2xl bg-amber-50 border-2 border-amber-300 p-6 space-y-2 shadow-sm">
              <div className="flex items-center gap-2 text-amber-900 font-extrabold text-base">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <span>
                  {selectedHospital.unavailable_reason || "Currently Unavailable"}
                </span>
              </div>
              <p className="text-sm text-amber-950 leading-relaxed">
                We apologize for the inconvenience. This hospital is currently at full capacity /
                unavailable for online bookings.
              </p>
            </div>

            {recommendedHosp && (
              <div className="rounded-2xl bg-white border-2 border-[#0D9488] p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1.5">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#0D9488]">
                    Recommended Nearby Available Hospital
                  </span>
                  <h2 className="text-xl font-extrabold text-[#0F172A]">
                    {recommendedHosp.name}
                  </h2>
                  <p className="text-sm text-[#334155] flex items-center gap-1.5">
                    <MapPin className="w-4 h-4 text-[#0D9488]" />
                    <span>
                      {recommendedHosp.area} · {recommendedHosp.hospital_type} ·{" "}
                      <strong className="text-[#10B981]">● Available Now</strong>
                    </span>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => openHospital(recommendedHosp)}
                  className="shrink-0 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-extrabold shadow-sm"
                >
                  <span>Switch to {recommendedHosp.name}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        ) : (
          /* AVAILABLE HOSPITAL: DOCTORS INSIDE */
          <section className="space-y-4">
            {/* Specialist & Language Preferences Bar */}
            <div className="rounded-2xl bg-white border border-[#E2E8F0] p-4 sm:p-5 shadow-sm space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0F172A] flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-[#0D9488]" />
                    <span>
                      Doctors Inside {selectedHospital.name} ({displayedDoctors.length})
                    </span>
                  </h2>
                  <p className="text-xs text-[#334155]">
                    Choose your preferred specialist & consultation language — passed directly to the doctor.
                  </p>
                </div>
                {(specialistPref !== "All Specialists" || languagePref !== "Any Language") && (
                  <button
                    type="button"
                    onClick={() => {
                      setSpecialistPref("All Specialists");
                      setLanguagePref("Any Language");
                    }}
                    className="text-xs font-bold text-[#0284C7] hover:underline self-start sm:self-center"
                  >
                    Clear Preferences
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Specialist Preference
                  </label>
                  <select
                    value={specialistPref}
                    onChange={(e) => setSpecialistPref(e.target.value)}
                    aria-label="Specialist Preference"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
                  >
                    {SPECIALIST_OPTIONS.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#334155] mb-1">
                    Preferred Consultation Language
                  </label>
                  <select
                    value={languagePref}
                    onChange={(e) => setLanguagePref(e.target.value)}
                    aria-label="Preferred Consultation Language"
                    className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-sm font-semibold text-[#0F172A]"
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {lang}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {noExactMatchFallback && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs sm:text-sm font-semibold text-amber-900">
                No exact match found for <strong>{specialistPref}</strong> ({languagePref}) in{" "}
                <strong>{selectedHospital.name}</strong> right now. Showing other available doctors in this hospital below:
              </div>
            )}

            {bookingMsg && (
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm font-semibold text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" />
                <span>{bookingMsg}</span>
              </div>
            )}

            {loadingDocs ? (
              <div className="h-40 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
            ) : hospitalDoctors.length === 0 ? (
              <div className="rounded-2xl bg-white border border-[#E2E8F0] p-8 text-center space-y-2 shadow-sm">
                <Stethoscope className="w-8 h-8 text-[#0284C7] mx-auto" />
                <h3 className="text-lg font-bold text-[#0F172A]">
                  No doctors are currently registered under this hospital yet
                </h3>
                <p className="text-sm text-[#334155]">
                  Ask a doctor on another device or tab to Sign Up and select{" "}
                  <strong>{selectedHospital.name}</strong> — they will appear here automatically within 3 seconds.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {displayedDoctors.map((doc) => (
                  <div
                    key={doc.id}
                    className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-lg font-bold text-[#0F172A]">{doc.name}</h3>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                doc.is_online || doc.availability_status === "Online"
                                  ? "bg-emerald-50 text-[#10B981] border border-emerald-200"
                                  : "bg-slate-100 text-[#334155] border border-[#E2E8F0]"
                              }`}
                            >
                              {doc.is_online || doc.availability_status === "Online"
                                ? "● Online Now"
                                : doc.availability_status}
                            </span>
                          </div>
                          <p className="text-sm font-semibold text-[#0D9488] mt-0.5">
                            {doc.specialty} · {doc.registration_number}
                          </p>
                          <p className="text-xs text-[#334155] flex items-center gap-1 mt-1">
                            <Languages className="w-3.5 h-3.5 text-[#0284C7]" />
                            <span>Speaks: {doc.languages.join(", ")}</span>
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xl font-extrabold text-[#0F172A] tabular-nums">
                            ₹{doc.consultation_fee_inr}
                          </div>
                          <div className="text-xs text-[#334155]">Consult Fee</div>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                      <div className="text-xs font-bold text-[#0F172A]">
                        Select Open Time Slot
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {doc.slots.map((slot) => (
                          <button
                            key={slot.id}
                            type="button"
                            disabled={slot.is_booked}
                            onClick={() => {
                              setBookingErr("");
                              setBookingDoctor(doc);
                              setSelectedSlot(slot);
                              setBookingLang(
                                languagePref !== "Any Language"
                                  ? languagePref
                                  : doc.languages?.[0] || "English"
                              );
                            }}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors tabular-nums ${
                              slot.is_booked
                                ? "bg-slate-100 text-slate-400 border-[#E2E8F0] cursor-not-allowed line-through"
                                : "bg-emerald-50 hover:bg-[#0D9488] text-[#0F766E] hover:text-white border-emerald-200"
                            }`}
                          >
                            {slot.date.slice(5)} · {slot.time}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Booking Modal */}
        {bookingDoctor && selectedSlot && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
            <form
              onSubmit={confirmBooking}
              className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl p-6 space-y-4"
            >
              <div>
                <h3 className="text-lg font-bold text-[#0F172A]">Confirm Slot Booking</h3>
                <p className="text-sm text-[#334155] mt-0.5">
                  {bookingDoctor.name} ({bookingDoctor.specialty}) · {selectedSlot.date} at{" "}
                  {selectedSlot.time}
                </p>
              </div>

              {bookingErr && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-[#DC2626]">
                  {bookingErr}
                </div>
              )}

              <div className="flex gap-2">
                {(["Video", "In-Clinic"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setConsultType(type)}
                    className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 ${
                      consultType === type
                        ? "bg-[#0D9488] text-white border-[#0D9488]"
                        : "bg-[#F8FAFC] text-[#334155] border-[#E2E8F0]"
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{type} Consult</span>
                  </button>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Preferred Consultation Language
                </label>
                <select
                  value={bookingLang}
                  onChange={(e) => setBookingLang(e.target.value)}
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A]"
                >
                  {["English", "Kannada", "Tamil", "Hindi"].map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#334155] mb-1">
                  Symptoms / Reason for Visit
                </label>
                <textarea
                  rows={3}
                  value={symptoms}
                  onChange={(e) => setSymptoms(e.target.value)}
                  placeholder="Describe your symptoms for the doctor..."
                  className="w-full rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-sm text-[#0F172A]"
                />
              </div>

              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setBookingDoctor(null);
                    setSelectedSlot(null);
                  }}
                  className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-bold text-[#334155]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bookingBusy}
                  className="flex-1 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-sm font-bold flex items-center justify-center gap-1.5"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>{bookingBusy ? "Booking..." : `Book · ₹${bookingDoctor.consultation_fee_inr}`}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // Hospital-First Directory List
  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Building2 className="w-6 h-6 text-[#0D9488]" />
              <h1 className="text-xl font-extrabold text-[#0F172A]">
                Bengaluru Hospitals Directory (Government & Private)
              </h1>
            </div>
            <p className="text-sm text-[#334155] mt-1">
              Choose an available hospital to view doctors inside and book a live consultation slot.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenAISymptoms}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 text-xs font-bold shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>AI Symptom Guide</span>
          </button>
        </div>

        <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-[#475569] absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search hospital name, area (RR Nagar, Jayanagar), or specialty..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] text-sm text-[#0F172A]"
            />
          </div>

          <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
            {(["All", "Government", "Private"] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                  typeFilter === t
                    ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                    : "text-[#334155]"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setAvailableOnly((v) => !v)}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold border transition-colors ${
              availableOnly
                ? "bg-[#10B981] text-white border-[#10B981]"
                : "bg-white text-[#334155] border-[#E2E8F0]"
            }`}
          >
            {availableOnly ? "Available Only ✓" : "Available Only"}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredHospitals.map((hosp) => {
          const isAvail = hosp.status === "Available";
          return (
            <div
              key={hosp.id}
              className={`rounded-2xl bg-white border p-6 shadow-sm flex flex-col justify-between gap-4 ${
                isAvail ? "border-[#E2E8F0]" : "border-amber-200 bg-amber-50/20"
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        hosp.hospital_type === "Government"
                          ? "bg-teal-50 text-[#0D9488] border border-teal-200"
                          : "bg-sky-50 text-[#0284C7] border border-sky-200"
                      }`}
                    >
                      {hosp.hospital_type}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        isAvail
                          ? "bg-emerald-50 text-[#10B981] border border-emerald-200"
                          : "bg-red-50 text-[#DC2626] border border-red-200"
                      }`}
                    >
                      {isAvail ? "● Available Now" : "● Currently Unavailable"}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#334155] tabular-nums">
                    {hosp.doctor_count} Doctors
                  </span>
                </div>

                <div>
                  <h2 className="text-lg font-extrabold text-[#0F172A]">{hosp.name}</h2>
                  <p className="text-sm text-[#334155] flex items-center gap-1.5 mt-1">
                    <MapPin className="w-4 h-4 text-[#0D9488] shrink-0" />
                    <span>{hosp.area}</span>
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {hosp.specialties.map((sp) => (
                    <span
                      key={sp}
                      className="px-2.5 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
                    >
                      {sp}
                    </span>
                  ))}
                </div>

                {!isAvail && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-950">
                    <strong>{hosp.unavailable_reason}</strong> — Click below to view apology &
                    recommended nearby hospital ({hosp.recommended_hospital_name}).
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1 text-xs text-[#334155]">
                  {hosp.accepted_schemes.slice(0, 2).map((sc) => (
                    <span
                      key={sc}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0]"
                    >
                      <ShieldCheck className="w-3 h-3 text-[#0D9488]" />
                      {sc}
                    </span>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => openHospital(hosp)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-extrabold ${
                    isAvail
                      ? "bg-[#0D9488] hover:bg-[#0F766E] text-white"
                      : "bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300"
                  }`}
                >
                  <span>{isAvail ? "View Doctors Inside →" : "View Referral →"}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
