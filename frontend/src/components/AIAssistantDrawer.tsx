"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Send,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { AIReportExplanation, AISymptomResponse, MedicalReport, SlotItem } from "@/lib/types";

interface AIAssistantDrawerProps {
  open: boolean;
  patientId?: number | null;
  initialTab?: "symptoms" | "report";
  initialReport?: MedicalReport | null;
  vaultReports: MedicalReport[];
  onClose: () => void;
  onQuickBook: (doctorId: number, slot: SlotItem | null, symptomsSummary: string) => Promise<void>;
}

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export function AIAssistantDrawer({
  open,
  patientId = null,
  initialTab = "symptoms",
  initialReport = null,
  vaultReports,
  onClose,
  onQuickBook,
}: AIAssistantDrawerProps) {
  const [tab, setTab] = useState<"symptoms" | "report">(initialTab);
  const [symptomText, setSymptomText] = useState("");
  const [listening, setListening] = useState(false);
  const [voiceNote, setVoiceNote] = useState("");
  const [symptomLoading, setSymptomLoading] = useState(false);
  const [symptomResult, setSymptomResult] = useState<AISymptomResponse | null>(null);
  const [bookingDocId, setBookingDocId] = useState<number | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState("");

  const [reportText, setReportText] = useState("");
  const [selectedReportId, setSelectedReportId] = useState<number | undefined>(undefined);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportResult, setReportResult] = useState<AIReportExplanation | null>(null);
  const [error, setError] = useState("");

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab, open]);

  useEffect(() => {
    if (initialReport) {
      setTab("report");
      setReportText(initialReport.raw_text);
      setSelectedReportId(initialReport.id);
      if (initialReport.ai_summary) {
        setReportResult(initialReport.ai_summary);
      } else {
        handleExplainText(initialReport.raw_text, initialReport.id);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialReport]);

  function toggleVoiceInput() {
    setVoiceNote("");
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote(
        "Web Speech API not supported in this browser; please type or tap a sample symptom below."
      );
      return;
    }

    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event) => {
      let transcript = "";
      for (let i = 0; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript + " ";
      }
      setSymptomText(transcript.trim());
    };
    rec.onerror = () => {
      setListening(false);
      setVoiceNote("Microphone access denied or unavailable. You can type your symptoms below.");
    };
    rec.onend = () => {
      setListening(false);
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function handleAnalyzeSymptoms(inputText?: string) {
    const query = (inputText ?? symptomText).trim();
    if (!query) return;
    setError("");
    setBookingSuccess("");
    setSymptomLoading(true);
    try {
      const res = await api.analyzeSymptoms(query, patientId ?? undefined);
      setSymptomResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to analyze symptoms");
    } finally {
      setSymptomLoading(false);
    }
  }

  async function handleExplainText(textOverride?: string, reportIdOverride?: number) {
    const payloadText = (textOverride ?? reportText).trim();
    if (!payloadText) return;
    setError("");
    setReportLoading(true);
    try {
      const res = await api.explainReport(payloadText, reportIdOverride ?? selectedReportId);
      setReportResult(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to simplify lab report");
    } finally {
      setReportLoading(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setReportLoading(true);
    try {
      const res = await api.explainReportFile(file);
      setReportResult(res);
      if (res.extracted_preview) {
        setReportText(res.extracted_preview);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read uploaded file");
    } finally {
      setReportLoading(false);
      e.target.value = "";
    }
  }

  async function handleBookSuggested(docId: number, slot: SlotItem | null) {
    setBookingDocId(docId);
    setError("");
    try {
      await onQuickBook(
        docId,
        slot,
        symptomResult?.structured_summary || symptomText || "AI-assisted consultation"
      );
      setBookingSuccess("Consultation slot booked and synced to your Patient Dashboard!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Booking failed");
    } finally {
      setBookingDocId(null);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-[2px]">
      <div className="w-full max-w-xl bg-white h-full shadow-2xl border-l border-[#E2E8F0] flex flex-col">
        <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0D9488]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-[#0F172A]">CareSync Agentic AI</h2>
              <p className="text-sm text-[#334155]">
                Voice Symptom Triage · Smart Slot Booking · Lab Report Explainer
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-200/70 text-[#334155]"
            aria-label="Close AI Assistant"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-6 pt-3 pb-2 border-b border-[#E2E8F0] flex gap-2 bg-white">
          <button
            type="button"
            onClick={() => setTab("symptoms")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              tab === "symptoms"
                ? "bg-[#0D9488] text-white"
                : "bg-[#F8FAFC] text-[#334155] hover:text-[#0F172A] border border-[#E2E8F0]"
            }`}
          >
            Symptom Intake & Booking
          </button>
          <button
            type="button"
            onClick={() => setTab("report")}
            className={`flex-1 py-2 px-3 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
              tab === "report"
                ? "bg-[#0284C7] text-white"
                : "bg-[#F8FAFC] text-[#334155] hover:text-[#0F172A] border border-[#E2E8F0]"
            }`}
          >
            Lab Report Explainer
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-[#DC2626] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {tab === "symptoms" ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
                    Describe your symptoms (Voice or Text)
                  </label>
                  <button
                    type="button"
                    onClick={toggleVoiceInput}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                      listening
                        ? "bg-[#DC2626] text-white border-[#DC2626] animate-pulse"
                        : "bg-teal-50 text-[#0D9488] border-teal-200 hover:bg-teal-100"
                    }`}
                  >
                    {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{listening ? "Stop Listening" : "Speak Symptoms (en-IN)"}</span>
                  </button>
                </div>

                {voiceNote && <p className="text-xs text-[#0284C7]">{voiceNote}</p>}

                <textarea
                  rows={3}
                  value={symptomText}
                  onChange={(e) => setSymptomText(e.target.value)}
                  placeholder='e.g. "I have had a high fever and body ache for 2 days"'
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
                />

                <div className="flex flex-wrap gap-1.5">
                  {[
                    "I have had a high fever and body ache for 2 days",
                    "Mild chest tightness and elevated BP since morning",
                    "Persistent dry cough and wheezing at night",
                    "Skin rash and itching on forearms for 3 days",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => {
                        setSymptomText(sample);
                        handleAnalyzeSymptoms(sample);
                      }}
                      className="text-xs px-2.5 py-1 rounded-lg bg-[#F8FAFC] hover:bg-teal-50 text-[#334155] hover:text-[#0D9488] border border-[#E2E8F0] text-left"
                    >
                      {sample}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={symptomLoading || !symptomText.trim()}
                  onClick={() => handleAnalyzeSymptoms()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2"
                >
                  {symptomLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>Analyze Symptoms & Match Specialist</span>
                </button>
              </div>

              {symptomResult && (
                <div className="space-y-4 pt-2">
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#0284C7] uppercase tracking-wider">
                        {symptomResult.ai_provider}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          symptomResult.urgency_level.startsWith("Urgent")
                            ? "bg-red-100 text-[#DC2626]"
                            : "bg-emerald-100 text-[#10B981]"
                        }`}
                      >
                        {symptomResult.urgency_level}
                      </span>
                    </div>

                    <p className="text-sm text-[#0F172A] font-medium leading-relaxed">
                      {symptomResult.structured_summary}
                    </p>

                    <div className="flex flex-wrap gap-1.5">
                      {symptomResult.extracted_symptoms.map((s) => (
                        <span
                          key={s}
                          className="px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>

                    <p className="text-sm text-[#334155] bg-white p-3 rounded-xl border border-[#E2E8F0]">
                      <strong className="text-[#0F172A]">Care Advice:</strong>{" "}
                      {symptomResult.care_advice}
                    </p>
                  </div>

                  {bookingSuccess && (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
                      <span>{bookingSuccess}</span>
                    </div>
                  )}

                  <div className="space-y-2.5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                      1-Click Recommended {symptomResult.recommended_specialty}s
                    </h4>
                    {symptomResult.recommended_doctors.map((doc) => (
                      <div
                        key={doc.id}
                        className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-sm text-[#0F172A]">{doc.name}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-[#10B981] font-semibold">
                              {doc.availability_status}
                            </span>
                          </div>
                          <p className="text-sm text-[#334155] mt-0.5">{doc.hospital_name}</p>
                          <p className="text-xs font-semibold text-[#0D9488] mt-1 tabular-nums">
                            ₹{doc.consultation_fee_inr} ·{" "}
                            {doc.next_slot
                              ? `Next: ${doc.next_slot.date} at ${doc.next_slot.time}`
                              : "Next available tomorrow"}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={bookingDocId === doc.id}
                          onClick={() => handleBookSuggested(doc.id, doc.next_slot)}
                          className="shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                        >
                          <CalendarCheck className="w-3.5 h-3.5" />
                          <span>{bookingDocId === doc.id ? "Booking..." : "Book Slot"}</span>
                        </button>
                      </div>
                    ))}
                  </div>

                  <p className="text-sm text-[#334155] italic">{symptomResult.disclaimer}</p>
                </div>
              )}
            </>
          ) : (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
                    Select Vault Report or Upload PDF / Text
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".txt,.pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 text-xs font-semibold"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload PDF / TXT</span>
                  </button>
                </div>

                {vaultReports.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {vaultReports.map((rep) => (
                      <button
                        key={rep.id}
                        type="button"
                        onClick={() => {
                          setSelectedReportId(rep.id);
                          setReportText(rep.raw_text);
                          handleExplainText(rep.raw_text, rep.id);
                        }}
                        className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border ${
                          selectedReportId === rep.id
                            ? "bg-sky-50 border-[#0284C7] text-[#0284C7]"
                            : "bg-[#F8FAFC] border-[#E2E8F0] text-[#334155] hover:text-[#0F172A]"
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>{rep.title}</span>
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows={5}
                  value={reportText}
                  onChange={(e) => {
                    setReportText(e.target.value);
                    setSelectedReportId(undefined);
                  }}
                  placeholder="Paste lab report text (e.g., Hemoglobin: 13.8 g/dL, HbA1c: 6.4 %, Vitamin D: 18.2 ng/mL)..."
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs font-mono text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#0284C7]"
                />

                <button
                  type="button"
                  disabled={reportLoading || !reportText.trim()}
                  onClick={() => handleExplainText()}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-sky-700 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2"
                >
                  {reportLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>Simplify Lab Report Biomarkers</span>
                </button>
              </div>

              {reportResult && (
                <div className="space-y-4 pt-2">
                  <div className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#0284C7]">
                        {reportResult.ai_provider}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums ${
                          reportResult.abnormal_count > 0
                            ? "bg-red-100 text-[#DC2626]"
                            : "bg-emerald-100 text-[#10B981]"
                        }`}
                      >
                        {reportResult.abnormal_count} Flagged
                      </span>
                    </div>
                    <p className="text-sm text-[#0F172A] font-medium leading-relaxed">
                      {reportResult.overall_summary}
                    </p>
                  </div>

                  {reportResult.biomarkers.length > 0 && (
                    <div className="space-y-2">
                      {reportResult.biomarkers.map((bio) => (
                        <div
                          key={bio.name}
                          className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-sm text-[#0F172A]">{bio.name}</span>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-[#0F172A] tabular-nums">
                                {bio.value}
                              </span>
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                                  bio.status === "Normal"
                                    ? "bg-emerald-50 text-[#10B981] border border-emerald-200"
                                    : "bg-red-50 text-[#DC2626] border border-red-200"
                                }`}
                              >
                                {bio.status_label || (bio.status === "Normal" ? "Normal" : `Attention Needed (${bio.status})`)}
                              </span>
                            </div>
                          </div>
                          <p className="text-sm text-[#334155] tabular-nums">
                            Reference: {bio.reference_range}
                          </p>
                          <p className="text-xs text-[#0F172A] leading-relaxed">{bio.explanation}</p>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-1.5">
                    <h4 className="text-xs font-bold text-[#0F172A] uppercase tracking-wider">
                      Recommended Next Steps
                    </h4>
                    <ul className="list-disc pl-4 text-sm text-[#334155] space-y-1">
                      {reportResult.recommended_next_steps.map((step, i) => (
                        <li key={i}>{step}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                    {reportResult.disclaimer}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
