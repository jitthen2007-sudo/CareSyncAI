"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Ambulance,
  CheckCircle2,
  Clock,
  Database,
  Droplets,
  ExternalLink,
  MapPin,
  Navigation,
  PhoneCall,
  Plus,
  RefreshCw,
  ShieldAlert,
  Volume2,
  VolumeX,
} from "lucide-react";
import { api } from "@/lib/api";
import { AmbulanceDriver, SOSAlert } from "@/lib/types";

interface DriverDashboardProps {
  drivers: AmbulanceDriver[];
  selectedDriverId: number | null;
  onSelectDriver: (id: number) => void;
  sosAlerts: SOSAlert[];
  onRefresh: () => Promise<void>;
  onSOSUpdated?: (sos: SOSAlert) => void;
  onOpenDataManager: (tab?: "reset" | "add", role?: "patient" | "doctor" | "driver") => void;
}

export function DriverDashboard({
  drivers,
  selectedDriverId,
  onSelectDriver,
  sosAlerts,
  onRefresh,
  onSOSUpdated,
  onOpenDataManager,
}: DriverDashboardProps) {
  const currentDriver = drivers.find((d) => d.id === selectedDriverId) || drivers[0] || null;
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState("");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const lastActiveCountRef = useRef<number>(
    sosAlerts.filter((s) => s.status.toLowerCase() === "active").length
  );

  useEffect(() => {
    const activeCount = sosAlerts.filter((s) => s.status.toLowerCase() === "active").length;
    if (soundEnabled && activeCount > lastActiveCountRef.current) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          const ctx = new AudioCtx();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(880, ctx.currentTime);
          osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15);
          gain.gain.setValueAtTime(0.08, ctx.currentTime);
          gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          osc.stop(ctx.currentTime + 0.45);
        }
      } catch {
        // Ignore audio context autoplay restrictions
      }
    }
    lastActiveCountRef.current = activeCount;
  }, [sosAlerts, soundEnabled]);

  async function handleDutyChange(status: AmbulanceDriver["duty_status"]) {
    if (!currentDriver) return;
    await api.updateDriverStatus(currentDriver.id, status);
    await onRefresh();
  }

  async function handleAcceptAndDispatch(sosId: number) {
    if (!currentDriver) return;
    setUpdatingId(sosId);
    setActionError("");
    try {
      const updated = await api.acceptSOS(sosId, {
        driver_id: currentDriver.id,
        driver_name: currentDriver.name,
        vehicle_number: currentDriver.vehicle_number,
      });
      onSOSUpdated?.(updated);
    } catch (err) {
      setActionError(
        err instanceof Error
          ? err.message
          : "This SOS dispatch was already claimed by another ambulance."
      );
      await onRefresh();
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleSOSAction(sosId: number, status: SOSAlert["status"]) {
    if (!currentDriver) return;
    setUpdatingId(sosId);
    setActionError("");
    try {
      const updated = await api.updateSOSStatus(sosId, { driver_id: currentDriver.id, status });
      onSOSUpdated?.(updated);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Failed to update SOS status.");
      await onRefresh();
    } finally {
      setUpdatingId(null);
    }
  }

  if (!currentDriver) {
    return (
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-8 sm:p-10 text-center shadow-sm space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-[#DC2626] mx-auto">
          <Ambulance className="w-7 h-7" />
        </div>
        <h2 className="text-xl font-bold text-[#0F172A]">No Ambulance Drivers Added Yet</h2>
        <p className="text-sm text-[#334155] max-w-md mx-auto">
          Add your own Ambulance Driver & Vehicle profile or restore default Bengaluru dispatch units.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => onOpenDataManager("add", "driver")}
            className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-sm font-bold inline-flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>+ Add My Ambulance</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenDataManager("reset", "driver")}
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
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-red-50 border border-red-200 flex items-center justify-center text-[#DC2626] shrink-0">
            <Ambulance className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {drivers.length > 1 ? (
                <select
                  value={currentDriver.id}
                  onChange={(e) => onSelectDriver(Number(e.target.value))}
                  className="text-lg font-bold text-[#0F172A] bg-transparent border-b border-dashed border-[#CBD5E1] focus:outline-none"
                >
                  {drivers.map((drv) => (
                    <option key={drv.id} value={drv.id}>
                      {drv.name} · {drv.vehicle_number}
                    </option>
                  ))}
                </select>
              ) : (
                <h1 className="text-lg sm:text-xl font-bold text-[#0F172A] tabular-nums">
                  {currentDriver.name} · {currentDriver.vehicle_number}
                </h1>
              )}
              <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0284C7] border border-sky-200">
                {currentDriver?.ambulance_type}
              </span>
            </div>
            <p className="text-sm text-[#334155] mt-1">
              Base: {currentDriver?.base_location} · {currentDriver?.phone}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#334155]">
            Duty Status:
          </span>
          <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
            {(["Available", "En Route", "Busy"] as const).map((status) => {
              const active = currentDriver?.duty_status === status;
              return (
                <button
                  key={status}
                  type="button"
                  onClick={() => handleDutyChange(status)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    active
                      ? status === "Available"
                        ? "bg-[#10B981] text-white shadow-sm"
                        : status === "En Route"
                        ? "bg-[#0284C7] text-white shadow-sm"
                        : "bg-[#DC2626] text-white shadow-sm"
                      : "text-[#334155] hover:text-[#0F172A]"
                  }`}
                >
                  {status}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="p-2 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC] text-[#334155]"
            title="Refresh Live SOS Feed"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </section>

      <section className="space-y-4">
        {actionError && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-semibold text-[#DC2626] flex items-center justify-between gap-3">
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError("")}
              className="text-xs underline font-bold"
            >
              Dismiss
            </button>
          </div>
        )}
        {sosAlerts.some((s) => s.status.toLowerCase() === "active") && (
          <div className="rounded-2xl bg-[#DC2626] text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-md animate-pulse">
            <div className="flex items-center gap-2.5 text-sm font-extrabold">
              <ShieldAlert className="w-5 h-5 shrink-0" />
              <span>
                INCOMING EMERGENCY SOS: {sosAlerts.filter((s) => s.status.toLowerCase() === "active").length} patient(s) requesting immediate ambulance dispatch!
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-red-800/80 hover:bg-red-900 text-xs font-bold inline-flex items-center gap-1.5"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              <span>{soundEnabled ? "Chime On" : "Muted"}</span>
            </button>
          </div>
        )}

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-[#DC2626]" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              Live SOS Emergency Dispatch Feed (Bengaluru Zone)
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#334155] tabular-nums">
            {sosAlerts.filter((s) => s.status.toLowerCase() !== "resolved").length} Open Dispatches
          </span>
        </div>

        {sosAlerts.length === 0 ? (
          <div className="rounded-2xl bg-white border border-[#E2E8F0] p-10 text-center text-sm text-[#334155]">
            No emergency alerts right now. Stay on standby.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {sosAlerts.map((sos) => {
              const normStatus = sos.status.toLowerCase();
              const isResolved = normStatus === "resolved";
              const isActive = normStatus === "active";
              const isAccepted = normStatus === "accepted" || normStatus === "dispatched";
              const isArrived = normStatus === "arrived";
              return (
                <div
                  key={sos.id}
                  className={`rounded-2xl bg-white border-2 p-5 shadow-sm space-y-4 ${
                    isActive
                      ? "border-[#DC2626]"
                      : isResolved
                      ? "border-[#E2E8F0] opacity-75"
                      : "border-[#0284C7]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                            isActive
                              ? "bg-[#DC2626] text-white animate-pulse"
                              : isAccepted
                              ? "bg-[#0284C7] text-white"
                              : isArrived
                              ? "bg-[#10B981] text-white"
                              : "bg-slate-200 text-[#334155]"
                          }`}
                        >
                          SOS #{sos.id} · {sos.status}
                        </span>
                        <span className="text-xs font-bold text-[#0F172A] tabular-nums flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-[#0D9488]" />
                          ETA {sos.eta_minutes} mins · {sos.distance_km} km
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-[#0F172A] mt-2">{sos.patient_name}</h3>
                      <p className="text-sm text-[#334155] flex items-center gap-1.5 mt-0.5 tabular-nums">
                        <PhoneCall className="w-3.5 h-3.5 text-[#0D9488]" />
                        {sos.patient_phone}
                      </p>
                    </div>

                    <div className="px-3.5 py-2 rounded-xl bg-red-50 border border-red-200 text-center shrink-0">
                      <div className="flex items-center justify-center gap-1 text-xs font-bold uppercase text-[#DC2626]">
                        <Droplets className="w-3 h-3" />
                        <span>Blood</span>
                      </div>
                      <div className="text-xl font-extrabold text-[#DC2626] leading-tight">
                        {sos.blood_group}
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#0F172A] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                        {sos.location_label}
                      </span>
                      <a
                        href={`https://www.google.com/maps?q=${sos.lat},${sos.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#0284C7] hover:underline tabular-nums"
                      >
                        <span>
                          {sos.lat.toFixed(4)}°N, {sos.lng.toFixed(4)}°E
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>

                    <div className="relative h-28 rounded-lg bg-gradient-to-br from-teal-50 via-white to-sky-50 border border-[#E2E8F0] overflow-hidden flex items-center justify-between px-6">
                      <div
                        className="absolute inset-0 opacity-30"
                        style={{
                          backgroundImage: "radial-gradient(#94A3B8 1px, transparent 1px)",
                          backgroundSize: "16px 16px",
                        }}
                      />
                      <div className="relative z-10 flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-[#0284C7] text-white flex items-center justify-center shadow">
                          <Ambulance className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-[#0F172A] mt-1 bg-white/90 px-1.5 rounded">
                          {currentDriver?.vehicle_number || "KA-01-AG-4012"}
                        </span>
                      </div>

                      <div className="relative z-10 flex-1 mx-3 border-t-2 border-dashed border-[#0D9488] flex items-center justify-center">
                        <span className="-mt-5 px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-xs font-bold text-[#0D9488] tabular-nums">
                          {sos.distance_km} km · {sos.eta_minutes}m
                        </span>
                      </div>

                      <div className="relative z-10 flex flex-col items-center">
                        <div className="w-8 h-8 rounded-full bg-[#DC2626] text-white flex items-center justify-center shadow">
                          <MapPin className="w-4 h-4" />
                        </div>
                        <span className="text-xs font-bold text-[#0F172A] mt-1 bg-white/90 px-1.5 rounded">
                          Patient SOS
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 space-y-2 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-[#0F172A]">
                      <AlertTriangle className="w-4 h-4 text-amber-600" />
                      <span>Critical Emergency Card</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <span className="text-[#334155]">Allergies: </span>
                        <strong className="text-[#DC2626]">
                          {sos.allergies?.length ? sos.allergies.join(", ") : "None Known"}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[#334155]">Chronic Conditions: </span>
                        <strong className="text-[#0F172A]">
                          {sos.chronic_conditions?.length
                            ? sos.chronic_conditions.join(", ")
                            : "None"}
                        </strong>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {isActive && (
                      <button
                        type="button"
                        disabled={updatingId === sos.id}
                        onClick={() => handleAcceptAndDispatch(sos.id)}
                        className="flex-1 flex items-center justify-center gap-1.5 py-3 px-4 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-sm"
                      >
                        <Navigation className="w-4 h-4" />
                        <span>
                          {updatingId === sos.id
                            ? "Accepting Dispatch..."
                            : "Accept & Dispatch Ambulance"}
                        </span>
                      </button>
                    )}

                    {isAccepted && (
                      <button
                        type="button"
                        disabled={updatingId === sos.id}
                        onClick={() => handleSOSAction(sos.id, "Arrived")}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#0284C7] hover:bg-sky-700 text-white font-bold text-xs"
                      >
                        <MapPin className="w-4 h-4" />
                        <span>Mark Arrived at Scene</span>
                      </button>
                    )}

                    {(isAccepted || isArrived) && (
                      <button
                        type="button"
                        disabled={updatingId === sos.id}
                        onClick={() => handleSOSAction(sos.id, "Resolved")}
                        className="flex-1 flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#10B981] hover:bg-emerald-600 text-white font-bold text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Handover Complete (Resolve)</span>
                      </button>
                    )}

                    {isResolved && (
                      <div className="w-full text-center py-2 text-xs font-semibold text-[#10B981]">
                        Patient safely handed over to hospital triage.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
