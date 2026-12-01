"use client";

import React, { useMemo, useState } from "react";
import {
  CalendarCheck,
  CheckCircle2,
  Languages,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Video,
} from "lucide-react";
import { Doctor, SlotItem } from "@/lib/types";

interface DoctorDirectoryProps {
  doctors: Doctor[];
  initialSchemeFilter?: string;
  onBookSlot: (
    doctorId: number,
    slot: SlotItem,
    consultationType: string,
    symptomsSummary: string,
    preferredLanguage?: string,
    specialistRequired?: string
  ) => Promise<void>;
  onOpenAISymptoms: () => void;
  onOpenDataManager?: () => void;
}

export function DoctorDirectory({
  doctors,
  initialSchemeFilter = "All",
  onBookSlot,
  onOpenAISymptoms,
  onOpenDataManager,
}: DoctorDirectoryProps) {
  const [search, setSearch] = useState("");
  const [specialty, setSpecialty] = useState("All");
  const [language, setLanguage] = useState("All");
  const [availability, setAvailability] = useState("All");
  const [scheme, setScheme] = useState(initialSchemeFilter);
  const [maxFee, setMaxFee] = useState<number>(1500);

  const [selectedDoctor, setSelectedDoctor] = useState<Doctor | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<SlotItem | null>(null);
  const [consultType, setConsultType] = useState<"Video" | "In-Clinic">("Video");
  const [preferredLang, setPreferredLang] = useState<string>("English");
  const [symptoms, setSymptoms] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookedMsg, setBookedMsg] = useState("");

  const specialties = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set([
          "General Physician",
          "Cardiologist",
          "Neurologist",
          "Dermatologist",
          "Pediatrician",
          "Orthopedic",
          "ENT Specialist",
          "Gynecologist",
          ...doctors.map((d) => d.specialty),
        ])
      ),
    ],
    [doctors]
  );

  const languages = useMemo(
    () => [
      "All",
      ...Array.from(
        new Set([
          "English",
          "Kannada",
          "Tamil",
          "Hindi",
          ...doctors.flatMap((d) => d.languages),
        ])
      ),
    ],
    [doctors]
  );

  const schemes = [
    "All",
    "Ayushman Bharat PM-JAY",
    "ABHA Cashless",
    "Karnataka Yashasvini",
    "Star Health Medi Classic",
    "HDFC ERGO Optima Secure",
  ];

  const filteredDoctors = useMemo(() => {
    return doctors.filter((d) => {
      if (specialty !== "All" && d.specialty !== specialty) return false;
      if (availability !== "All" && d.availability_status !== availability) return false;
      if (d.consultation_fee_inr > maxFee) return false;
      if (language !== "All" && !d.languages.includes(language)) return false;
      if (scheme !== "All" && !d.accepted_schemes.some((s) => s.includes(scheme))) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${d.name} ${d.specialty} ${d.hospital_name} ${d.locality}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [doctors, specialty, availability, maxFee, language, scheme, search]);

  async function confirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot) return;
    setBooking(true);
    try {
      await onBookSlot(
        selectedDoctor.id,
        selectedSlot,
        consultType,
        symptoms.trim() || `Consultation with ${selectedDoctor.name}`,
        preferredLang,
        specialty !== "All" ? specialty : selectedDoctor.specialty
      );
      setBookedMsg(
        `Booked ${selectedDoctor.name} (${preferredLang}) on ${selectedSlot.date} at ${selectedSlot.time} (${consultType})!`
      );
      setSelectedDoctor(null);
      setSelectedSlot(null);
      setSymptoms("");
    } finally {
      setBooking(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">
              Doctor Directory & Smart Slot Booking
            </h1>
            <p className="text-sm text-[#334155]">
              Verified KMC specialists in Bengaluru accepting Ayushman Bharat PM-JAY, ABHA & major insurers.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAISymptoms}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 text-xs font-bold shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>Not sure who to book? Ask AI Triage</span>
          </button>
        </div>

        {bookedMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{bookedMsg}</span>
          </div>
        )}

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 pt-1">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-[#334155] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search doctor, hospital, locality..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A]"
            />
          </div>

          <select
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          >
            {specialties.map((s) => (
              <option key={s} value={s}>
                {s === "All" ? "All Specialists" : s}
              </option>
            ))}
          </select>

          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          >
            {languages.map((l) => (
              <option key={l} value={l}>
                {l === "All" ? "Any Language" : l}
              </option>
            ))}
          </select>

          <select
            value={availability}
            onChange={(e) => setAvailability(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          >
            <option value="All">Any Availability</option>
            <option value="Online">Online Now</option>
            <option value="In-Consultation">In-Consultation</option>
            <option value="Offline">Offline</option>
          </select>

          <select
            value={scheme}
            onChange={(e) => setScheme(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          >
            {schemes.map((sc) => (
              <option key={sc} value={sc}>
                {sc === "All" ? "All Schemes / Insurance" : sc}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-3 text-sm text-[#334155]">
          <span>Max Consultation Fee:</span>
          <input
            type="range"
            min={500}
            max={1500}
            step={50}
            value={maxFee}
            onChange={(e) => setMaxFee(Number(e.target.value))}
            className="accent-[#0D9488]"
          />
          <strong className="text-[#0F172A] tabular-nums">Up to ₹{maxFee}</strong>
          <span className="ml-auto tabular-nums">
            Showing {filteredDoctors.length} of {doctors.length} Doctors
          </span>
        </div>
      </section>

      {/* Doctor Cards */}
      {filteredDoctors.length === 0 ? (
        <div className="rounded-2xl bg-white border border-[#E2E8F0] p-8 text-center space-y-3 shadow-sm">
          <h3 className="text-lg font-bold text-[#0F172A]">
            {doctors.length === 0 ? "No Doctors Added Yet" : "No Matching Doctors Found"}
          </h3>
          <p className="text-sm text-[#334155]">
            {doctors.length === 0
              ? "Click 'Manage / Reset Data' to add your custom doctor or restore sample doctors."
              : "Try clearing one of your filters above."}
          </p>
          {doctors.length === 0 && onOpenDataManager && (
            <button
              type="button"
              onClick={onOpenDataManager}
              className="px-4 py-2.5 rounded-xl bg-[#0D9488] text-white text-sm font-bold"
            >
              Manage / Reset Data
            </button>
          )}
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredDoctors.map((doc) => {
          const openSlots = doc.slots.filter((s) => !s.is_booked);
          return (
            <div
              key={doc.id}
              className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-bold text-[#0F172A]">{doc.name}</h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          doc.is_online || doc.availability_status === "Online"
                            ? "bg-emerald-50 text-[#10B981] border border-emerald-200"
                            : doc.availability_status === "In-Consultation"
                            ? "bg-sky-50 text-[#0284C7] border border-sky-200"
                            : "bg-slate-100 text-[#334155] border border-[#E2E8F0]"
                        }`}
                      >
                        {doc.is_online || doc.availability_status === "Online"
                          ? "● Online Now"
                          : doc.availability_status}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#0D9488] mt-0.5">
                      {doc.specialty} · {doc.qualifications}
                    </p>
                    <p className="text-sm text-[#334155] mt-0.5">
                      {doc.experience_years} yrs exp · Reg: {doc.registration_number}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-lg font-extrabold text-[#0F172A] tabular-nums">
                      ₹{doc.consultation_fee_inr}
                    </div>
                    <div className="flex items-center justify-end gap-1 text-xs font-semibold text-amber-600 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                      <span>{doc.rating}</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-1 text-sm text-[#334155]">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0D9488]" />
                    <span>{doc.hospital_name}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Languages className="w-3.5 h-3.5 text-[#0284C7]" />
                    <span>Speaks: {doc.languages.join(", ")}</span>
                  </div>
                </div>

                {/* Accepted Schemes */}
                <div className="flex flex-wrap gap-1.5">
                  {doc.accepted_schemes.map((sc) => (
                    <span
                      key={sc}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#334155]"
                    >
                      <ShieldCheck className="w-3 h-3 text-[#0D9488]" />
                      {sc}
                    </span>
                  ))}
                </div>
              </div>

              {/* Interactive Slot Picker */}
              <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
                <div className="text-xs font-bold text-[#0F172A]">
                  Available Slots ({openSlots.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  {doc.slots.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      disabled={slot.is_booked}
                      onClick={() => {
                        setSelectedDoctor(doc);
                        setSelectedSlot(slot);
                        setPreferredLang(
                          language !== "All" ? language : doc.languages?.[0] || "English"
                        );
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors tabular-nums ${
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
          );
        })}
      </div>
      )}

      {/* Slot Confirmation Modal */}
      {selectedDoctor && selectedSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <form
            onSubmit={confirmBooking}
            className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl p-6 space-y-4"
          >
            <div>
              <h3 className="text-lg font-bold text-[#0F172A]">Confirm Consultation Slot</h3>
              <p className="text-sm text-[#334155] mt-0.5">
                {selectedDoctor.name} ({selectedDoctor.specialty}) · {selectedSlot.date} at{" "}
                {selectedSlot.time}
              </p>
            </div>

            <div className="flex gap-2">
              {(["Video", "In-Clinic"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setConsultType(type)}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 ${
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
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Preferred Consultation Language
              </label>
              <select
                value={preferredLang}
                onChange={(e) => setPreferredLang(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-semibold text-[#0F172A]"
              >
                {["English", "Kannada", "Tamil", "Hindi"].map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Brief Symptoms / Reason for Visit (Auto-summarized for Doctor)
              </label>
              <textarea
                rows={3}
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder="e.g. Fever 100.2°F since yesterday evening and mild throat pain..."
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A]"
              />
            </div>

            <div className="flex items-center justify-between text-sm font-bold text-[#0F172A] pt-1">
              <span>Consultation Fee</span>
              <span className="tabular-nums text-[#0D9488]">
                ₹{selectedDoctor.consultation_fee_inr}
              </span>
            </div>

            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedDoctor(null);
                  setSelectedSlot(null);
                }}
                className="flex-1 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={booking}
                className="flex-1 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-bold flex items-center justify-center gap-1.5"
              >
                <CalendarCheck className="w-4 h-4" />
                <span>{booking ? "Confirming..." : "Confirm & Pay ₹" + selectedDoctor.consultation_fee_inr}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
