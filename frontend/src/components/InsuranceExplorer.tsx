"use client";

import React, { useMemo, useState } from "react";
import { Building2, CheckCircle2, Search, ShieldCheck, Stethoscope } from "lucide-react";
import { Doctor, InsuranceScheme } from "@/lib/types";

interface InsuranceExplorerProps {
  schemes: InsuranceScheme[];
  doctors: Doctor[];
  onFindCoveredDoctors: (schemeName: string) => void;
}

export function InsuranceExplorer({
  schemes,
  doctors,
  onFindCoveredDoctors,
}: InsuranceExplorerProps) {
  const [search, setSearch] = useState("");
  const [providerType, setProviderType] = useState<"All" | "Government" | "Private">("All");

  const filteredSchemes = useMemo(() => {
    return schemes.filter((s) => {
      if (providerType !== "All" && s.provider_type !== providerType) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const hay = `${s.name} ${s.tag} ${s.description} ${s.participating_hospitals.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [schemes, providerType, search]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#0D9488]" />
              <h1 className="text-xl font-bold text-[#0F172A]">
                Insurance & Govt Health Schemes Explorer
              </h1>
            </div>
            <p className="text-sm text-[#334155] mt-1">
              Explore Ayushman Bharat PM-JAY, ABHA Digital Health ID, Karnataka Yashasvini, and cashless private insurers mapped to CareSync doctors.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-[#334155] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search scheme, tag (PM-JAY, ABHA), or Bengaluru hospital..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A]"
            />
          </div>

          <div className="inline-flex rounded-xl bg-[#F8FAFC] p-1 border border-[#E2E8F0]">
            {(["All", "Government", "Private"] as const).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setProviderType(type)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                  providerType === type
                    ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                    : "text-[#334155]"
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredSchemes.map((scheme) => {
          const matchingDocs = doctors.filter((d) =>
            d.accepted_schemes.some((s) =>
              s.toLowerCase().includes(scheme.tag.toLowerCase().split(" ")[0]) ||
              scheme.name.toLowerCase().includes(s.toLowerCase().split(" ")[0])
            )
          );

          return (
            <div
              key={scheme.id}
              className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          scheme.provider_type === "Government"
                            ? "bg-teal-50 text-[#0D9488] border border-teal-200"
                            : "bg-sky-50 text-[#0284C7] border border-sky-200"
                        }`}
                      >
                        {scheme.provider_type} · {scheme.tag}
                      </span>
                    </div>
                    <h2 className="text-lg font-bold text-[#0F172A] mt-2">{scheme.name}</h2>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-xs font-bold text-[#0D9488] tabular-nums">
                      {scheme.coverage_amount_inr}
                    </div>
                  </div>
                </div>

                <p className="text-sm text-[#334155] leading-relaxed">{scheme.description}</p>

                <div className="text-xs bg-[#F8FAFC] p-3 rounded-xl border border-[#E2E8F0]">
                  <strong className="text-[#0F172A]">Eligibility: </strong>
                  <span className="text-[#334155]">{scheme.eligibility}</span>
                </div>

                <div className="space-y-1.5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                    Key Coverage Benefits
                  </h3>
                  {scheme.benefits.map((b, i) => (
                    <div key={i} className="flex items-start gap-1.5 text-xs text-[#0F172A]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#10B981] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5 pt-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                    Participating Bengaluru Hospitals
                  </h3>
                  <div className="flex flex-wrap gap-1.5">
                    {scheme.participating_hospitals.map((h) => (
                      <span
                        key={h}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#334155]"
                      >
                        <Building2 className="w-3 h-3 text-[#0284C7]" />
                        {h}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E2E8F0] flex items-center justify-between gap-2">
                <span className="text-sm text-[#334155] tabular-nums">
                  <strong className="text-[#0F172A]">{matchingDocs.length}</strong> participating
                  specialists on CareSync
                </span>
                <button
                  type="button"
                  onClick={() => onFindCoveredDoctors(scheme.name.split(" (")[0])}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  <span>Book Covered Doctor</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
