"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AUTH_STORAGE_KEY, StoredAuthSession } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    let target = "/login";
    try {
      const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoredAuthSession;
        const role = parsed?.user?.role;
        if (role === "patient") target = "/patient";
        else if (role === "doctor") target = "/doctor";
        else if (role === "driver") target = "/ambulance";
      }
    } catch {
      // Ignore malformed sessionStorage
    }
    setIsHydrated(true);
    router.replace(target);
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-teal-50 border border-teal-200 mx-auto animate-pulse" />
        <p className="text-base font-semibold text-[#0F172A]">
          {isHydrated ? "Opening CareSync..." : "Checking active session..."}
        </p>
      </div>
    </div>
  );
}
