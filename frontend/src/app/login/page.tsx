"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DataManagerModal } from "@/components/DataManagerModal";
import { NameFirstLogin } from "@/components/NameFirstLogin";
import { ActiveUserSession, AUTH_STORAGE_KEY } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const [dataModalOpen, setDataModalOpen] = useState(false);

  function handleSuccess(session: ActiveUserSession) {
    const target =
      session.role === "patient"
        ? "/patient"
        : session.role === "doctor"
        ? "/doctor"
        : "/ambulance";
    router.push(target);
  }

  return (
    <>
      <NameFirstLogin
        onSuccess={handleSuccess}
        onOpenDataManager={() => setDataModalOpen(true)}
      />

      <DataManagerModal
        open={dataModalOpen}
        initialTab="reset"
        initialFormRole="patient"
        onClose={() => setDataModalOpen(false)}
        onDataReset={async () => {
          if (typeof window !== "undefined") {
            localStorage.removeItem(AUTH_STORAGE_KEY);
          }
        }}
        onPatientCreated={async (p) => {
          const s: ActiveUserSession = { id: p.id, name: p.name, role: "patient", profile: p };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setDataModalOpen(false);
          router.push("/patient");
        }}
        onDoctorCreated={async (d) => {
          const s: ActiveUserSession = { id: d.id, name: d.name, role: "doctor", profile: d };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setDataModalOpen(false);
          router.push("/doctor");
        }}
        onDriverCreated={async (drv) => {
          const s: ActiveUserSession = { id: drv.id, name: drv.name, role: "driver", profile: drv };
          localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setDataModalOpen(false);
          router.push("/ambulance");
        }}
      />
    </>
  );
}
