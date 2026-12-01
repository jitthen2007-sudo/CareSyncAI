"use client";

import React, { useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, Video, VideoOff, Wifi, X } from "lucide-react";
import { Appointment } from "@/lib/types";

interface LiveVideoCallModalProps {
  open: boolean;
  appointment: Appointment | null;
  participantRole: "patient" | "doctor";
  onClose: () => void;
}

export function LiveVideoCallModal({
  open,
  appointment,
  participantRole,
  onClose,
}: LiveVideoCallModalProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const [status, setStatus] = useState("Initializing camera & microphone...");
  const [connected, setConnected] = useState(false);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [mediaError, setMediaError] = useState("");

  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!open || !appointment) return;

    let cancelled = false;
    let peerInstance: {
      destroy: () => void;
      on: (ev: string, cb: (...args: unknown[]) => void) => void;
      call: (id: string, stream: MediaStream) => {
        on: (ev: string, cb: (...args: unknown[]) => void) => void;
      };
    } | null = null;
    let retryTimer: ReturnType<typeof setInterval> | null = null;

    const myId =
      participantRole === "doctor"
        ? `caresync-appt-${appointment.id}-doctor-${appointment.doctor_id}`
        : `caresync-appt-${appointment.id}-patient-${appointment.patient_id}`;
    const targetId =
      participantRole === "doctor"
        ? `caresync-appt-${appointment.id}-patient-${appointment.patient_id}`
        : `caresync-appt-${appointment.id}-doctor-${appointment.doctor_id}`;
    const apptPatientName = appointment.patient_name || "Patient";
    const apptDoctorName = appointment.doctor_name || "Doctor";

    async function startPeerCall() {
      setConnected(false);
      setMediaError("");
      setElapsed(0);
      setStatus("Requesting camera & microphone...");

      let localStream: MediaStream | null = null;
      try {
        if (navigator.mediaDevices?.getUserMedia) {
          localStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          streamRef.current = localStream;
          if (localVideoRef.current && !cancelled) {
            localVideoRef.current.srcObject = localStream;
          }
        } else {
          setMediaError("Camera/Mic requires HTTPS or localhost in this browser.");
        }
      } catch {
        setMediaError(
          "Camera/Microphone permission denied or unavailable on non-HTTPS origin. Signaling room is still active."
        );
      }

      if (cancelled) return;
      setStatus(`Joining PeerJS room (${myId})...`);

      const { default: Peer } = await import("peerjs");
      if (cancelled) return;

      const peer = new Peer(myId);
      peerInstance = peer as unknown as typeof peerInstance;

      const attachRemoteStream = (remoteStream: MediaStream) => {
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream;
        }
        setConnected(true);
        setStatus("Connected Live (2-Way Video & Audio)");
        if (retryTimer) {
          clearInterval(retryTimer);
          retryTimer = null;
        }
      };

      peer.on("open", () => {
        if (cancelled) return;
        setStatus(
          participantRole === "doctor"
            ? `Waiting for ${apptPatientName} to join...`
            : `Calling ${apptDoctorName}...`
        );

        const tryDial = () => {
          if (cancelled || !localStream) return;
          const call = peer.call(targetId, localStream);
          call?.on("stream", (remoteStream: MediaStream) => {
            attachRemoteStream(remoteStream);
          });
        };

        tryDial();
        retryTimer = setInterval(() => {
          tryDial();
        }, 3000);
      });

      peer.on("call", (incomingCall) => {
        if (localStream) {
          incomingCall.answer(localStream);
        } else {
          incomingCall.answer();
        }
        incomingCall.on("stream", (remoteStream: MediaStream) => {
          attachRemoteStream(remoteStream);
        });
      });

      peer.on("error", (err: { type?: string; message?: string }) => {
        if (err?.type === "peer-unavailable") {
          setStatus(
            participantRole === "doctor"
              ? `Room open (${myId}) — waiting for Patient...`
              : `Waiting for Doctor to join room (${targetId})...`
          );
        } else if (err?.message) {
          setStatus(`Signaling status: ${err.message}`);
        }
      });
    }

    startPeerCall();

    return () => {
      cancelled = true;
      if (retryTimer) clearInterval(retryTimer);
      peerInstance?.destroy();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [open, appointment, participantRole]);

  useEffect(() => {
    if (!connected) return;
    const t = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [connected]);

  function toggleMic() {
    const next = !micOn;
    setMicOn(next);
    streamRef.current?.getAudioTracks().forEach((tr) => {
      tr.enabled = next;
    });
  }

  function toggleCam() {
    const next = !camOn;
    setCamOn(next);
    streamRef.current?.getVideoTracks().forEach((tr) => {
      tr.enabled = next;
    });
  }

  if (!open || !appointment) return null;

  const myRoomId =
    participantRole === "doctor"
      ? `caresync-appt-${appointment.id}-doctor-${appointment.doctor_id}`
      : `caresync-appt-${appointment.id}-patient-${appointment.patient_id}`;

  const timerLabel = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(
    elapsed % 60
  ).padStart(2, "0")}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-sm p-4">
      <div className="w-full max-w-4xl bg-slate-950 text-white rounded-3xl border border-slate-800 shadow-2xl overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-6 py-4 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                  connected
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                }`}
              >
                <Wifi className="w-3.5 h-3.5" />
                <span>{connected ? `LIVE · ${timerLabel}` : status}</span>
              </span>
              <span className="text-xs text-slate-400 font-mono">
                Appt #{appointment.id} · Peer: {myRoomId}
              </span>
            </div>
            <h2 className="text-lg font-bold mt-1">
              {participantRole === "doctor"
                ? `Teleconsultation with ${appointment.patient_name}`
                : `Teleconsultation with ${appointment.doctor_name}`}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
            aria-label="Close Video Call"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Video Feeds */}
        <div className="relative bg-black min-h-[340px] sm:min-h-[420px] flex items-center justify-center">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="w-full h-full max-h-[460px] object-cover"
          />

          {!connected && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-2 bg-slate-950/75">
              <div className="w-16 h-16 rounded-full bg-teal-500/20 border-2 border-[#0D9488] flex items-center justify-center text-[#0D9488] animate-pulse">
                <Video className="w-8 h-8" />
              </div>
              <p className="text-base font-bold text-white">{status}</p>
              <p className="text-xs text-slate-300 max-w-md">
                {participantRole === "patient"
                  ? "Keep this window open — you will connect automatically as soon as your Doctor clicks Join Live Video Call."
                  : "Keep this window open — you will connect automatically as soon as your Patient clicks Join Live Video Call."}
              </p>
              {mediaError && (
                <p className="text-xs text-amber-300 bg-amber-950/60 border border-amber-700/60 px-3 py-2 rounded-xl max-w-md">
                  {mediaError}
                </p>
              )}
            </div>
          )}

          {/* Local Self-View PiP */}
          <div className="absolute bottom-4 right-4 w-36 sm:w-44 aspect-video rounded-xl overflow-hidden border-2 border-slate-700 bg-slate-900 shadow-lg">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-1 left-2 text-[10px] font-bold bg-black/60 px-1.5 py-0.5 rounded">
              You ({participantRole === "doctor" ? "Doctor" : "Patient"})
            </span>
          </div>
        </div>

        {/* Controls */}
        <div className="px-6 py-4 bg-slate-900 border-t border-slate-800 flex items-center justify-center gap-4">
          <button
            type="button"
            onClick={toggleMic}
            className={`px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 border ${
              micOn
                ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
                : "bg-red-600 border-red-500 text-white"
            }`}
          >
            {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{micOn ? "Mute" : "Unmuted Off"}</span>
          </button>

          <button
            type="button"
            onClick={toggleCam}
            className={`px-4 py-2.5 rounded-xl font-bold text-sm flex items-center gap-2 border ${
              camOn
                ? "bg-slate-800 border-slate-700 text-white hover:bg-slate-700"
                : "bg-red-600 border-red-500 text-white"
            }`}
          >
            {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            <span>{camOn ? "Camera On" : "Camera Off"}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-sm flex items-center gap-2"
          >
            <PhoneOff className="w-4 h-4" />
            <span>Leave Call</span>
          </button>
        </div>
      </div>
    </div>
  );
}
