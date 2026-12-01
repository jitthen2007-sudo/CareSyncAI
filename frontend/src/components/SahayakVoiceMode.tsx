"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Ambulance,
  CalendarCheck,
  Check,
  Droplets,
  FileText,
  Loader2,
  Mic,
  MicOff,
  Moon,
  Pill,
  Repeat,
  Send,
  Stethoscope,
  Sun,
  Sunrise,
  Utensils,
  Volume2,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { Patient, SahayakLanguage, VoiceAgentResponse, VoiceVisualCard } from "@/lib/types";

interface SahayakVoiceModeProps {
  patient: Patient | null;
  onDataChanged: () => Promise<void>;
}

type SpeechRecInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

const LANGUAGES: {
  code: SahayakLanguage;
  label: string;
  native: string;
  greeting: string;
  cardLabels: {
    doctor: string;
    medicine: string;
    report: string;
    sos: string;
  };
  samplePrompts: string[];
}[] = [
  {
    code: "en-IN",
    label: "English",
    native: "English (IN)",
    greeting:
      "Hello! I am CareSync Sahayak. Tell me how you feel, or tap any picture card below.",
    cardLabels: {
      doctor: "Book a Doctor",
      medicine: "My Medicines",
      report: "Lab Report Check",
      sos: "Emergency SOS",
    },
    samplePrompts: [
      "I have fever and body ache for 2 days",
      "Read my medicines",
      "Check my lab report",
      "Check O- blood availability",
    ],
  },
  {
    code: "kn-IN",
    label: "Kannada",
    native: "ಕನ್ನಡ",
    greeting:
      "ನಮಸ್ಕಾರ! ನಾನು ಕೇರ್‌ಸಿಂಕ್ ಸಹಾಯಕ. ನಿಮಗೆ ಏನು ತೊಂದರೆ ಇದೆ ಎಂದು ಹೇಳಿ, ಅಥವಾ ಕೆಳಗಿನ ಚಿತ್ರವನ್ನು ಒತ್ತಿ.",
    cardLabels: {
      doctor: "ವೈದ್ಯರನ್ನು ಭೇಟಿ ಮಾಡಿ",
      medicine: "ನನ್ನ ಔಷಧಿಗಳು",
      report: "ಲ್ಯಾಬ್ ವರದಿ ನೋಡಿ",
      sos: "ತುರ್ತು ಎಸ್‌ಒಎಸ್",
    },
    samplePrompts: [
      "ನನಗೆ ಎರಡು ದಿನದಿಂದ ಜ್ವರ ಇದೆ",
      "ನನ್ನ ಔಷಧಿಗಳನ್ನು ಓದಿ",
      "ನನ್ನ ಲ್ಯಾಬ್ ವರದಿ ಹೇಳಿ",
    ],
  },
  {
    code: "ta-IN",
    label: "Tamil",
    native: "தமிழ்",
    greeting:
      "வணக்கம்! நான் கேர்சிங்க் சகாயக். உங்கள் உடல்நிலை பற்றி சொல்லுங்கள், அல்லது கீழே உள்ள படத்தைத் தொடவும்.",
    cardLabels: {
      doctor: "மருத்துவரைப் பார்க்க",
      medicine: "என் மருந்துகள்",
      report: "ஆய்வக அறிக்கை",
      sos: "அவசர SOS",
    },
    samplePrompts: [
      "எனக்கு இரண்டு நாளாக காய்ச்சல் உள்ளது",
      "என் மருந்துகளைப் படியுங்கள்",
      "என் அறிக்கையை சொல்லுங்கள்",
    ],
  },
  {
    code: "hi-IN",
    label: "Hindi",
    native: "हिन्दी",
    greeting:
      "नमस्ते! मैं केयरसिंक सहायक हूँ। अपनी तबीयत के बारे में बताएं, या नीचे दिए गए चित्र को दबाएं।",
    cardLabels: {
      doctor: "डॉक्टर से मिलें",
      medicine: "मेरी दवाइयाँ",
      report: "जांच रिपोर्ट देखें",
      sos: "आपातकालीन SOS",
    },
    samplePrompts: [
      "मुझे दो दिन से बुखार और दर्द है",
      "मेरी दवाइयाँ पढ़कर सुनाएं",
      "मेरी जांच रिपोर्ट बताएं",
    ],
  },
];

function mapPreferredLanguage(pref?: string): SahayakLanguage {
  const lower = (pref || "").toLowerCase();
  if (lower.includes("kannada")) return "kn-IN";
  if (lower.includes("tamil")) return "ta-IN";
  if (lower.includes("hindi")) return "hi-IN";
  return "en-IN";
}

export function SahayakVoiceMode({ patient, onDataChanged }: SahayakVoiceModeProps) {
  const [language, setLanguage] = useState<SahayakLanguage>(() =>
    mapPreferredLanguage(patient?.preferred_language)
  );
  const [speechSpeed, setSpeechSpeed] = useState<"slow" | "normal">("slow");

  useEffect(() => {
    if (patient?.preferred_language) {
      setLanguage(mapPreferredLanguage(patient.preferred_language));
    }
  }, [patient?.preferred_language]);
  const [autoLoop, setAutoLoop] = useState(true);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [processing, setProcessing] = useState(false);

  const [transcript, setTranscript] = useState("");
  const [manualText, setManualText] = useState("");
  const [response, setResponse] = useState<VoiceAgentResponse | null>(null);
  const [pendingAction, setPendingAction] = useState<Record<string, unknown> | null>(null);
  const [micWarning, setMicWarning] = useState("");

  const recRef = useRef<SpeechRecInstance | null>(null);
  const loopEnabledRef = useRef(autoLoop);
  const langRef = useRef(language);
  loopEnabledRef.current = autoLoop;
  langRef.current = language;

  const activeLangPack = LANGUAGES.find((l) => l.code === language) || LANGUAGES[0];

  const speakText = useCallback(
    (text: string, langCode: SahayakLanguage, onDone?: () => void) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        onDone?.();
        return;
      }
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = langCode;
      utter.rate = speechSpeed === "slow" ? 0.78 : 1.0;
      utter.pitch = 1.0;

      const voices = window.speechSynthesis.getVoices();
      const matched =
        voices.find((v) => v.lang.toLowerCase() === langCode.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(langCode.slice(0, 2).toLowerCase()));
      if (matched) utter.voice = matched;

      setSpeaking(true);
      utter.onend = () => {
        setSpeaking(false);
        onDone?.();
      };
      utter.onerror = () => {
        setSpeaking(false);
        onDone?.();
      };
      window.speechSynthesis.speak(utter);
    },
    [speechSpeed]
  );

  const startListening = useCallback(() => {
    setMicWarning("");
    if (typeof window === "undefined") return;
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecInstance;
      webkitSpeechRecognition?: new () => SpeechRecInstance;
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      setMicWarning(
        "Voice microphone is unavailable in this browser. Tap a big picture card or type below."
      );
      return;
    }

    try {
      window.speechSynthesis?.cancel();
      setSpeaking(false);
      const rec = new Rec();
      rec.lang = langRef.current;
      rec.interimResults = true;
      rec.continuous = false;

      let finalSpoken = "";
      rec.onresult = (e) => {
        let txt = "";
        for (let i = 0; i < e.results.length; i++) {
          txt += e.results[i][0].transcript + " ";
        }
        finalSpoken = txt.trim();
        setTranscript(finalSpoken);
      };

      rec.onerror = () => {
        setListening(false);
        setMicWarning("Could not access microphone. You can tap any action card or type below.");
      };

      rec.onend = () => {
        setListening(false);
        if (finalSpoken) {
          sendToVoiceAgent(finalSpoken, false);
        }
      };

      recRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setMicWarning("Microphone failed to start. Please use a picture card or text box below.");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function sendToVoiceAgent(text: string, confirmFlag = false) {
    const clean = text.trim();
    if (!clean) return;
    if (!patient?.id) {
      setMicWarning("Please sign in as a Patient first.");
      return;
    }
    setProcessing(true);
    setMicWarning("");
    try {
      const res = await api.voiceAgent({
        message: clean,
        language: langRef.current,
        patient_id: patient.id,
        confirm_pending: confirmFlag,
        pending_action: pendingAction,
      });
      setResponse(res);
      setPendingAction(res.pending_confirmation);
      await onDataChanged();

      speakText(res.spoken_reply, res.language, () => {
        // Automatic two-way loop: if Sahayak asks a question (e.g. booking confirm) and autoLoop is on, listen again!
        if (loopEnabledRef.current && res.pending_confirmation) {
          startListening();
        }
      });
    } catch (err) {
      setMicWarning(err instanceof Error ? err.message : "Could not reach Sahayak server");
    } finally {
      setProcessing(false);
    }
  }

  function handleOrbClick() {
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    if (!response && !transcript) {
      speakText(activeLangPack.greeting, language, () => {
        if (loopEnabledRef.current) {
          startListening();
        }
      });
    } else {
      startListening();
    }
  }

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined") {
        window.speechSynthesis?.cancel();
      }
      recRef.current?.stop();
    };
  }, []);

  function renderVisualCard(card: VoiceVisualCard, idx: number) {
    if (card.type === "prescription_item") {
      const morning = Boolean(card.morning);
      const noon = Boolean(card.noon);
      const night = Boolean(card.night);
      const afterFood = Boolean(card.after_food);
      const medName = String(card.medicine_name || "Medicine");
      const spokenLine = `${medName}. ${morning ? "Morning. " : ""}${noon ? "Afternoon. " : ""}${
        night ? "Night. " : ""
      }${afterFood ? "Take after food." : "Take before food."}`;

      return (
        <div
          key={idx}
          className="rounded-2xl bg-white border-2 border-[#E2E8F0] p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#0D9488]">
                <Pill className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-lg font-extrabold text-[#0F172A]">{medName}</h4>
                <p className="text-sm text-[#334155]">
                  {String(card.dosage || "")} · {String(card.duration || "")}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => speakText(spokenLine, language)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 text-sm font-bold"
            >
              <Volume2 className="w-4 h-4" />
              <span>Listen</span>
            </button>
          </div>

          {/* Visual Time Icons (Zero-Reading Friendly) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div
              className={`rounded-xl p-3 border text-center ${
                morning
                  ? "bg-amber-50 border-amber-300 text-amber-900"
                  : "bg-slate-50 border-[#E2E8F0] text-slate-400 opacity-50"
              }`}
            >
              <Sunrise className="w-7 h-7 mx-auto mb-1 text-amber-500" />
              <div className="text-sm font-bold">Morning</div>
            </div>

            <div
              className={`rounded-xl p-3 border text-center ${
                noon
                  ? "bg-sky-50 border-sky-300 text-sky-900"
                  : "bg-slate-50 border-[#E2E8F0] text-slate-400 opacity-50"
              }`}
            >
              <Sun className="w-7 h-7 mx-auto mb-1 text-[#0284C7]" />
              <div className="text-sm font-bold">Noon</div>
            </div>

            <div
              className={`rounded-xl p-3 border text-center ${
                night
                  ? "bg-indigo-50 border-indigo-300 text-indigo-900"
                  : "bg-slate-50 border-[#E2E8F0] text-slate-400 opacity-50"
              }`}
            >
              <Moon className="w-7 h-7 mx-auto mb-1 text-indigo-600" />
              <div className="text-sm font-bold">Night</div>
            </div>

            <div className="rounded-xl p-3 border bg-teal-50 border-teal-300 text-teal-900 text-center">
              <Utensils className="w-7 h-7 mx-auto mb-1 text-[#0D9488]" />
              <div className="text-sm font-bold">
                {afterFood ? "After Food" : "Before Food"}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (card.type === "booking_confirm" || card.type === "booking_confirmed") {
      const confirmed = card.type === "booking_confirmed";
      const docName = String(card.doctor_name || "Doctor");
      const slotTime = String(card.slot_time || "Today");
      const spokenLine = confirmed
        ? `Confirmed! ${docName} at ${slotTime}.`
        : `Would you like to book ${docName} at ${slotTime}? Fee is ${String(card.fee_inr || 600)} rupees.`;

      return (
        <div
          key={idx}
          className={`rounded-2xl border-2 p-5 shadow-sm space-y-4 ${
            confirmed ? "bg-emerald-50 border-[#10B981]" : "bg-white border-[#0284C7]"
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-[#0284C7]">
                <CalendarCheck className="w-6 h-6" />
              </div>
              <div>
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#0284C7]">
                  {confirmed ? "Visit Booked ✓" : "Confirm Doctor Visit"}
                </span>
                <h4 className="text-xl font-extrabold text-[#0F172A]">{docName}</h4>
                <p className="text-sm font-semibold text-[#334155] tabular-nums">
                  {String(card.specialty || "")} · {String(card.slot_date || "Today")} at{" "}
                  {slotTime} · ₹{String(card.fee_inr || 600)}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => speakText(spokenLine, language)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E2E8F0] text-[#0284C7] text-sm font-bold"
            >
              <Volume2 className="w-4 h-4" />
              <span>Listen</span>
            </button>
          </div>

          {!confirmed && pendingAction && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => sendToVoiceAgent("Yes, confirm booking", true)}
                className="py-3.5 px-5 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-extrabold text-base flex items-center justify-center gap-2"
              >
                <Check className="w-5 h-5" />
                <span>Yes, Book Visit</span>
              </button>
              <button
                type="button"
                onClick={() => sendToVoiceAgent("No, cancel", false)}
                className="py-3.5 px-5 rounded-xl bg-white hover:bg-red-50 border-2 border-[#E2E8F0] text-[#0F172A] font-bold text-base flex items-center justify-center gap-2"
              >
                <X className="w-5 h-5 text-[#DC2626]" />
                <span>No, Cancel</span>
              </button>
            </div>
          )}
        </div>
      );
    }

    if (card.type === "lab_biomarker") {
      const isNormal = card.status === "Normal";
      const line = `${String(card.name)}. ${isNormal ? "Normal." : "Attention needed."} ${String(
        card.explanation || ""
      )}`;
      return (
        <div
          key={idx}
          className={`rounded-2xl border-2 p-4 flex items-center justify-between gap-3 ${
            isNormal ? "bg-emerald-50/70 border-[#10B981]" : "bg-red-50/70 border-[#DC2626]"
          }`}
        >
          <div>
            <span
              className={`text-xs font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                isNormal ? "bg-[#10B981] text-white" : "bg-[#DC2626] text-white"
              }`}
            >
              {isNormal ? "Normal" : "Attention Needed"}
            </span>
            <h4 className="text-base font-extrabold text-[#0F172A] mt-1.5">
              {String(card.name)} ({String(card.value)})
            </h4>
            <p className="text-sm text-[#334155] mt-0.5">{String(card.explanation)}</p>
          </div>
          <button
            type="button"
            onClick={() => speakText(line, language)}
            className="shrink-0 p-3 rounded-xl bg-white border border-[#E2E8F0] text-[#0284C7]"
            aria-label="Listen to lab marker"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>
      );
    }

    if (card.type === "blood_stock") {
      return (
        <div
          key={idx}
          className="rounded-2xl bg-white border-2 border-[#E2E8F0] p-5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-[#DC2626]">
              <Droplets className="w-6 h-6" />
            </div>
            <div>
              <h4 className="text-lg font-extrabold text-[#0F172A]">
                Blood Group {String(card.blood_group || "")}:{" "}
                {String(card.units_available ?? 0)} Units
              </h4>
              <p className="text-sm text-[#334155]">
                {String(card.bank_name || "")} · {String(card.locality || "")}
              </p>
            </div>
          </div>
        </div>
      );
    }

    if (card.type === "sos_active") {
      return (
        <div
          key={idx}
          className="rounded-2xl bg-red-50 border-2 border-[#DC2626] p-5 flex items-center gap-4"
        >
          <div className="w-14 h-14 rounded-2xl bg-[#DC2626] text-white flex items-center justify-center shrink-0 animate-pulse">
            <Ambulance className="w-8 h-8" />
          </div>
          <div>
            <h4 className="text-lg font-extrabold text-[#DC2626]">
              Ambulance On The Way (ETA {String(card.eta_minutes || 5)} mins)
            </h4>
            <p className="text-sm text-[#0F172A] font-medium">
              Emergency Card Sent: Blood {String(card.blood_group || "O+")} · Driver notified with live GPS.
            </p>
          </div>
        </div>
      );
    }

    if (card.type === "reminder_set") {
      return (
        <div
          key={idx}
          className="rounded-2xl bg-emerald-50 border-2 border-[#10B981] p-4 flex items-center gap-3"
        >
          <Check className="w-6 h-6 text-[#10B981]" />
          <div className="text-base font-bold text-[#0F172A]">
            Daily Reminder Set: {String(card.medicine_name)} at {String(card.time)}
          </div>
        </div>
      );
    }

    return null;
  }

  return (
    <div className="space-y-6">
      {/* Language & Speech Speed Control Strip */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#334155]">
            Choose Language / ಭಾಷೆ / மொழி / भाषा
          </div>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => {
                  setLanguage(l.code);
                  speakText(l.greeting, l.code);
                }}
                className={`px-4 py-2 rounded-xl text-sm font-bold border transition-all ${
                  language === l.code
                    ? "bg-[#0D9488] text-white border-[#0D9488] shadow-sm"
                    : "bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:border-[#0D9488]"
                }`}
              >
                {l.native}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Slow & Clear vs Normal */}
          <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
            <button
              type="button"
              onClick={() => setSpeechSpeed("slow")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                speechSpeed === "slow"
                  ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                  : "text-[#334155]"
              }`}
            >
              Slow & Clear
            </button>
            <button
              type="button"
              onClick={() => setSpeechSpeed("normal")}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold ${
                speechSpeed === "normal"
                  ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                  : "text-[#334155]"
              }`}
            >
              Normal Speed
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAutoLoop((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
              autoLoop
                ? "bg-teal-50 text-[#0D9488] border-teal-200"
                : "bg-white text-[#334155] border-[#E2E8F0]"
            }`}
          >
            <Repeat className="w-4 h-4" />
            <span>{autoLoop ? "2-Way Voice Loop: ON" : "2-Way Voice Loop: OFF"}</span>
          </button>
        </div>
      </section>

      {/* Center Giant Pulsing Microphone Orb */}
      <section className="rounded-3xl bg-white border border-[#E2E8F0] p-6 sm:p-10 shadow-sm text-center space-y-6">
        <div className="space-y-1">
          <span className="text-xs font-extrabold uppercase tracking-widest text-[#0D9488]">
            CareSync Sahayak · Easy Voice Mode
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
            Tap the Big Green Button and Speak
          </h2>
        </div>

        <div className="flex justify-center py-2">
          <button
            type="button"
            onClick={handleOrbClick}
            aria-label={listening ? "Stop listening" : "Start voice conversation"}
            className={`relative w-40 h-40 sm:w-44 sm:h-44 rounded-full flex flex-col items-center justify-center text-white shadow-xl transition-transform active:scale-95 ${
              listening
                ? "bg-[#DC2626] ring-8 ring-red-200 animate-pulse"
                : speaking
                ? "bg-[#0284C7] ring-8 ring-sky-200"
                : "bg-[#0D9488] hover:bg-[#0F766E] ring-8 ring-teal-100"
            }`}
          >
            {processing ? (
              <Loader2 className="w-14 h-14 animate-spin" />
            ) : listening ? (
              <MicOff className="w-14 h-14" />
            ) : (
              <Mic className="w-14 h-14" />
            )}
            <span className="mt-2 text-sm font-extrabold uppercase tracking-wider">
              {processing
                ? "Thinking..."
                : listening
                ? "Listening..."
                : speaking
                ? "Speaking..."
                : "Tap & Speak"}
            </span>
          </button>
        </div>

        {/* Spoken Reply Card */}
        <div className="max-w-2xl mx-auto rounded-2xl bg-[#F8FAFC] border border-[#E2E8F0] p-5 space-y-3">
          {transcript && (
            <p className="text-sm text-[#334155]">
              <strong className="text-[#0F172A]">You said:</strong> &ldquo;{transcript}&rdquo;
            </p>
          )}
          <p className="text-lg sm:text-xl font-bold text-[#0F172A] leading-relaxed">
            {response ? response.spoken_reply : activeLangPack.greeting}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() =>
                speakText(response ? response.spoken_reply : activeLangPack.greeting, language)
              }
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white hover:bg-sky-50 border border-[#CBD5E1] text-[#0284C7] text-sm font-bold"
            >
              <Volume2 className="w-4 h-4" />
              <span>Listen Again</span>
            </button>
            {response?.english_clinical_summary && (
              <span className="text-xs px-3 py-1.5 rounded-lg bg-teal-50 text-[#0D9488] border border-teal-200 font-semibold">
                Doctor English Bridge Saved ✓
              </span>
            )}
          </div>
          {response?.disclaimer && (
            <p className="text-xs text-[#334155] pt-1">{response.disclaimer}</p>
          )}
        </div>

        {micWarning && (
          <p className="text-sm font-medium text-[#0284C7] max-w-xl mx-auto">{micWarning}</p>
        )}

        {/* Quick Voice Test Chips + Fallback Input */}
        <div className="max-w-2xl mx-auto space-y-3 pt-2">
          <div className="flex flex-wrap justify-center gap-2">
            {activeLangPack.samplePrompts.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => {
                  setTranscript(sample);
                  sendToVoiceAgent(sample, false);
                }}
                className="px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-teal-50 border border-[#E2E8F0] text-sm font-semibold text-[#0F172A]"
              >
                &ldquo;{sample}&rdquo;
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!manualText.trim()) return;
              setTranscript(manualText);
              sendToVoiceAgent(manualText, false);
              setManualText("");
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Or type here in English / ಕನ್ನಡ / தமிழ் / हिन्दी..."
              className="flex-1 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-3 text-base text-[#0F172A]"
            />
            <button
              type="submit"
              disabled={processing || !manualText.trim()}
              className="px-5 py-3 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm flex items-center gap-1.5"
            >
              <Send className="w-4 h-4" />
              <span>Ask</span>
            </button>
          </form>
        </div>
      </section>

      {/* 4 Large Visual Icon Action Cards with Listen Buttons */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            key: "doctor",
            title: activeLangPack.cardLabels.doctor,
            prompt: "I have fever and need to see a doctor",
            icon: <Stethoscope className="w-10 h-10 text-[#0D9488]" />,
            cardStyle: "bg-white border-teal-200 hover:border-[#0D9488]",
            iconBg: "bg-teal-50",
          },
          {
            key: "medicine",
            title: activeLangPack.cardLabels.medicine,
            prompt: "Read my active medicines",
            icon: <Pill className="w-10 h-10 text-[#0284C7]" />,
            cardStyle: "bg-white border-sky-200 hover:border-[#0284C7]",
            iconBg: "bg-sky-50",
          },
          {
            key: "report",
            title: activeLangPack.cardLabels.report,
            prompt: "Explain my latest lab report",
            icon: <FileText className="w-10 h-10 text-[#10B981]" />,
            cardStyle: "bg-white border-emerald-200 hover:border-[#10B981]",
            iconBg: "bg-emerald-50",
          },
          {
            key: "sos",
            title: activeLangPack.cardLabels.sos,
            prompt: "Emergency SOS ambulance needed now",
            icon: <Ambulance className="w-10 h-10 text-white" />,
            cardStyle: "bg-[#DC2626] border-[#DC2626] text-white",
            iconBg: "bg-red-700",
          },
        ].map((item) => {
          const isSOS = item.key === "sos";
          return (
            <div
              key={item.key}
              className={`rounded-2xl border-2 p-5 shadow-sm flex flex-col justify-between gap-4 transition-all ${item.cardStyle}`}
            >
              <button
                type="button"
                onClick={() => {
                  setTranscript(item.title);
                  sendToVoiceAgent(item.prompt, false);
                }}
                className="text-left space-y-3 focus:outline-none"
              >
                <div
                  className={`w-16 h-16 rounded-2xl flex items-center justify-center ${item.iconBg}`}
                >
                  {item.icon}
                </div>
                <div className={`text-xl font-extrabold ${isSOS ? "text-white" : "text-[#0F172A]"}`}>
                  {item.title}
                </div>
              </button>

              <button
                type="button"
                onClick={() => speakText(item.title, language)}
                className={`w-full py-2.5 px-3 rounded-xl text-sm font-bold flex items-center justify-center gap-2 border ${
                  isSOS
                    ? "bg-red-800/80 hover:bg-red-900 text-white border-red-400"
                    : "bg-[#F8FAFC] hover:bg-sky-50 text-[#0284C7] border-[#E2E8F0]"
                }`}
              >
                <Volume2 className="w-4 h-4" />
                <span>Listen 🔊</span>
              </button>
            </div>
          );
        })}
      </section>

      {/* Visual Response Cards (Bookings, Morning/Noon/Night Pills, Lab Biomarkers, SOS) */}
      {response && response.visual_cards.length > 0 && (
        <section className="space-y-4">
          <h3 className="text-lg font-extrabold text-[#0F172A]">
            Visual Cards for You
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {response.visual_cards.map((card, i) => renderVisualCard(card, i))}
          </div>
        </section>
      )}
    </div>
  );
}
