"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, MapPin, Navigation, PhoneCall, X } from "lucide-react";
import { api } from "@/lib/api";
import { Patient, SOSAlert } from "@/lib/types";

interface SOSModalProps {
  open: boolean;
  onClose: () => void;
  patient: Patient | null;
  onSOSTriggered: (alert: SOSAlert) => void;
}

export function SOSModal({ open, onClose, patient, onSOSTriggered }: SOSModalProps) {
  const [countdown, setCountdown] = useState(3);
  const [coords, setCoords] = useState({
    lat: 12.9784,
    lng: 77.6408,
    label: "100 Feet Road, Indiranagar, Bengaluru 560038",
  });
  const [sending, setSending] = useState(false);
  const [dispatchedAlert, setDispatchedAlert] = useState<SOSAlert | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) {
      setCountdown(3);
      setSending(false);
      setDispatchedAlert(null);
      setError("");
      return;
    }

    if (typeof navigator !== "undefined" && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setCoords({
            lat: Number(pos.coords.latitude.toFixed(4)),
            lng: Number(pos.coords.longitude.toFixed(4)),
            label: `Live GPS (${pos.coords.latitude.toFixed(4)}° N, ${pos.coords.longitude.toFixed(4)}° E) · Bengaluru`,
          });
        },
        () => {
          // Keep Bengaluru Indiranagar fallback
        },
        { timeout: 2500 }
      );
    }
  }, [open]);

  useEffect(() => {
    if (!open || dispatchedAlert || sending) return;
    if (countdown <= 0) {
      handleTriggerNow();
      return;
    }
    const timer = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, countdown, dispatchedAlert, sending]);

  async function handleTriggerNow() {
    if (sending || dispatchedAlert) return;
    setSending(true);
    setError("");
    try {
      const alert = await api.triggerSOS({
        patient_id: patient?.id,
        patient_name: patient?.name,
        patient_phone: patient?.phone,
        blood_group: patient?.blood_group || "O+",
        allergies: patient?.allergies || [],
        chronic_conditions: patient?.chronic_conditions || [],
        lat: coords.lat,
        lng: coords.lng,
        location_label: coords.label,
      });
      setDispatchedAlert(alert);
      onSOSTriggered(alert);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to broadcast SOS");
    } finally {
      setSending(false);
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden">
        <div className="bg-[#DC2626] px-6 py-4 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5" />
            <h2 className="font-bold text-base">Emergency SOS Dispatch</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-red-700/70 transition-colors"
            aria-label="Close SOS Modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {!dispatchedAlert ? (
            <>
              <div className="text-center space-y-3">
                <div className="mx-auto w-20 h-20 rounded-full bg-red-50 border-4 border-[#DC2626] flex items-center justify-center">
                  <span className="text-3xl font-extrabold text-[#DC2626] tabular-nums">
                    {sending ? "..." : countdown}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-[#0F172A]">
                  {sending ? "Broadcasting Emergency SOS..." : "Triggering SOS in " + countdown + "s"}
                </h3>
                <p className="text-sm text-[#334155]">
                  Broadcasting live GPS coordinates & Critical Medical Card (Blood Group{" "}
                  <strong className="text-[#0F172A]">{patient?.blood_group || "O+"}</strong>) to nearest
                  Bengaluru CareSync Ambulance & Hospital Triage.
                </p>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 text-[#0F172A] font-semibold">
                  <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                  <span>{coords.label}</span>
                </div>
                <div className="text-[#334155] tabular-nums">
                  GPS: {coords.lat}° N, {coords.lng}° E · Allergies:{" "}
                  {patient?.allergies?.join(", ") || "None"}
                </div>
              </div>

              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-[#DC2626]">
                  {error}
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 rounded-xl border border-[#E2E8F0] bg-white hover:bg-[#F8FAFC] text-[#0F172A] font-semibold text-sm"
                >
                  Cancel SOS
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleTriggerNow}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm"
                >
                  Send SOS Now
                </button>
              </div>
            </>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <CheckCircle2 className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-[#0F172A] text-sm">
                    SOS Alert #{dispatchedAlert.id} Broadcasted!
                  </h3>
                  <p className="text-sm text-[#334155] mt-1">
                    Alert is now live on the Ambulance Driver Dispatch Feed & Triage Desk.
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-[#334155]">Dispatch Status</span>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-[#DC2626]">
                    {dispatchedAlert.status}
                  </span>
                </div>
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-[#334155]">Nearest Unit Distance</span>
                  <span className="font-semibold text-[#0F172A]">{dispatchedAlert.distance_km} km</span>
                </div>
                <div className="flex items-center justify-between tabular-nums">
                  <span className="text-[#334155]">Estimated Arrival</span>
                  <span className="font-bold text-[#0D9488]">{dispatchedAlert.eta_minutes} mins</span>
                </div>
                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm text-[#334155]">
                  <span className="flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5 text-[#0284C7]" />
                    Switch to Ambulance Role to accept dispatch
                  </span>
                  <span className="flex items-center gap-1 font-semibold text-[#0F172A]">
                    <PhoneCall className="w-3.5 h-3.5 text-[#0D9488]" />
                    108 / 112
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-semibold text-sm"
              >
                Track Live on Dashboard
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
