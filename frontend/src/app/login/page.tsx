"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { DataManagerModal } from "@/components/DataManagerModal";
import { NameFirstLogin } from "@/components/NameFirstLogin";
import { AUTH_STORAGE_KEY, StoredAuthSession } from "@/lib/types";

export default function LoginPage() {
  const router = useRouter();
  const [dataModalOpen, setDataModalOpen] = useState(false);

  function handleSuccess(session: StoredAuthSession) {
    const target =
      session.user.role === "patient"
        ? "/patient"
        : session.user.role === "doctor"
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
            sessionStorage.removeItem(AUTH_STORAGE_KEY);
          }
        }}
        onPatientCreated={async (p) => {
          const s: StoredAuthSession = {
            user: { id: p.id, name: p.name, role: "patient", profile: p },
            token: `cs-patient-${p.id}`,
          };
          sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setDataModalOpen(false);
          router.push("/patient");
        }}
        onDoctorCreated={async (d) => {
          const s: StoredAuthSession = {
            user: { id: d.id, name: d.name, role: "doctor", profile: d },
            token: `cs-doctor-${d.id}`,
          };
          sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setDataModalOpen(false);
          router.push("/doctor");
        }}
        onDriverCreated={async (drv) => {
          const s: StoredAuthSession = {
            user: { id: drv.id, name: drv.name, role: "driver", profile: drv },
            token: `cs-driver-${drv.id}`,
          };
          sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(s));
          setDataModalOpen(false);
          router.push("/ambulance");
        }}
      />
    </>
  );
}
