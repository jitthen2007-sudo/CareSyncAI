"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ActiveUserSession, AUTH_STORAGE_KEY } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let target = "/login";
    try {
      const raw =
        localStorage.getItem(AUTH_STORAGE_KEY) ||
        localStorage.getItem("caresync_active_user");
      if (raw) {
        const parsed = JSON.parse(raw) as ActiveUserSession;
        if (parsed?.role === "patient") {
          target = "/patient";
        } else if (parsed?.role === "doctor") {
          target = "/doctor";
        } else if (parsed?.role === "driver") {
          target = "/ambulance";
        }
      }
    } catch {
      // Ignore malformed localStorage
    }
    setIsHydrated(true);
    router.replace(target);
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 mx-auto animate-pulse" />
        <p className="text-base font-semibold text-[#0F172A]">
          {isHydrated ? "Redirecting to your CareSync workspace..." : "Restoring your CareSync session..."}
        </p>
      </div>
    </div>
  );
}
