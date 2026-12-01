import React from "react";

interface CareSyncLogoProps {
  compact?: boolean;
}

export function CareSyncLogo({ compact = false }: CareSyncLogoProps) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="w-10 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] shadow-sm flex items-center justify-center shrink-0">
        <svg
          width="28"
          height="28"
          viewBox="0 0 36 36"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="CareSync Emblem"
        >
          <path
            d="M18 31C18 31 6 23.2 6 13.8C6 9.9 9.1 7 12.8 7C15.1 7 17.1 8.2 18 10C18.9 8.2 20.9 7 23.2 7C26.9 7 30 9.9 30 13.8C30 23.2 18 31 18 31Z"
            fill="#F0FDFA"
            stroke="#0D9488"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <path
            d="M18 12.5V21.5M13.5 17H22.5"
            stroke="#0284C7"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <circle cx="18" cy="10" r="2" fill="#0D9488" />
          <circle cx="11.5" cy="17" r="1.8" fill="#10B981" />
          <circle cx="24.5" cy="17" r="1.8" fill="#0284C7" />
        </svg>
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="flex items-center gap-1.5">
            <span className="text-lg font-extrabold tracking-tight text-[#0F172A]">
              Care<span className="text-[#0D9488]">Sync</span>
            </span>
            <span className="hidden sm:inline-block text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-teal-50 text-[#0D9488] border border-teal-200">
              ABDM
            </span>
          </div>
          <p className="text-[11px] font-medium text-[#475569]">
            Bengaluru Clinical Network
          </p>
        </div>
      )}
    </div>
  );
}
