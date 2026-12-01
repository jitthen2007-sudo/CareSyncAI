"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { ActiveUserSession, AUTH_STORAGE_KEY } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    try {
      const raw = localStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as ActiveUserSession;
        if (parsed?.role === "patient") {
          router.replace("/patient");
          return;
        }
        if (parsed?.role === "doctor") {
          router.replace("/doctor");
          return;
        }
        if (parsed?.role === "driver") {
          router.replace("/ambulance");
          return;
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
    router.replace("/login");
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 mx-auto animate-pulse" />
        <p className="text-base font-semibold text-[#0F172A]">
          Opening CareSync Onboarding...
        </p>
      </div>
    </div>
  );
}
