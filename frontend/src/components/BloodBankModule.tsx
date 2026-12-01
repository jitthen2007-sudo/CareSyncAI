"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Droplets,
  MapPin,
  PhoneCall,
  Siren,
  Users,
} from "lucide-react";
import { api } from "@/lib/api";
import { BloodRequest, BloodStock, DonationCamp } from "@/lib/types";

interface BloodBankModuleProps {
  stock: BloodStock[];
  requests: BloodRequest[];
  camps: DonationCamp[];
  onRefresh: () => Promise<void>;
}

export function BloodBankModule({
  stock,
  requests,
  camps,
  onRefresh,
}: BloodBankModuleProps) {
  const [reqBloodGroup, setReqBloodGroup] = useState("O-");
  const [unitsNeeded, setUnitsNeeded] = useState(2);
  const [hospitalName, setHospitalName] = useState("CareSync Apollo Clinic, Indiranagar");
  const [requesterPhone, setRequesterPhone] = useState("+91 98450 23145");
  const [urgency, setUrgency] = useState("Critical");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState("");
  const [campUpdatingId, setCampUpdatingId] = useState<number | null>(null);

  async function handleRequestBlood(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setNotice("");
    try {
      const created = await api.createBloodRequest({
        blood_group: reqBloodGroup,
        units_needed: unitsNeeded,
        hospital_name: hospitalName,
        requester_phone: requesterPhone,
        urgency,
      });
      setNotice(
        `Emergency Alert #${created.id} for ${created.units_needed} unit(s) of ${created.blood_group} broadcasted across Bengaluru blood centres!`
      );
      await onRefresh();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCampToggle(campId: number) {
    setCampUpdatingId(campId);
    try {
      await api.toggleCampRegistration(campId);
      await onRefresh();
    } finally {
      setCampUpdatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Droplets className="w-6 h-6 text-[#DC2626]" />
            <h1 className="text-xl font-bold text-[#0F172A]">
              Bengaluru Live Blood Bank & Donation Camps
            </h1>
          </div>
          <p className="text-sm text-[#334155] mt-1">
            Real-time unit availability across Rotary TTK, Manipal, St. John&apos;s & Victoria blood centres.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold">
          <span className="px-3 py-1.5 rounded-xl bg-red-50 text-[#DC2626] border border-red-200 tabular-nums">
            {stock.filter((s) => s.units_available <= s.critical_threshold).length} Critical Shortages
          </span>
        </div>
      </section>

      {notice && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* 8 Blood Group Inventory Grid */}
      <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
        {stock.map((item) => {
          const isCritical = item.units_available <= item.critical_threshold;
          return (
            <div
              key={item.id}
              className={`rounded-2xl p-4 border bg-white shadow-sm flex flex-col justify-between gap-2 ${
                isCritical ? "border-[#DC2626] ring-1 ring-red-200" : "border-[#E2E8F0]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xl font-extrabold ${
                    isCritical ? "text-[#DC2626]" : "text-[#0F172A]"
                  }`}
                >
                  {item.blood_group}
                </span>
                {isCritical ? (
                  <AlertTriangle className="w-4 h-4 text-[#DC2626]" />
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" />
                )}
              </div>

              <div>
                <div
                  className={`text-2xl font-extrabold tabular-nums ${
                    isCritical ? "text-[#DC2626]" : "text-[#0D9488]"
                  }`}
                >
                  {item.units_available}
                </div>
                <div className="text-xs font-semibold text-[#334155]">Units Ready</div>
              </div>

              <div className="pt-2 border-t border-[#E2E8F0] text-sm text-[#334155]">
                <div className="font-semibold text-[#0F172A] truncate">{item.bank_name}</div>
                <div className="truncate">{item.locality}</div>
                {isCritical && (
                  <button
                    type="button"
                    onClick={() => setReqBloodGroup(item.blood_group)}
                    className="mt-1.5 w-full py-1 rounded bg-[#DC2626] text-white font-bold"
                  >
                    Alert Shortage
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </section>

      {/* Emergency Blood Request + Active Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-5 rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Siren className="w-5 h-5 text-[#DC2626]" />
            <h2 className="text-lg font-bold text-[#0F172A]">Request Emergency Blood</h2>
          </div>

          <form onSubmit={handleRequestBlood} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Blood Group
                </label>
                <select
                  value={reqBloodGroup}
                  onChange={(e) => setReqBloodGroup(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm font-bold text-[#DC2626]"
                >
                  {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Units Needed
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={unitsNeeded}
                  onChange={(e) => setUnitsNeeded(Number(e.target.value))}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Hospital / Clinic in Bengaluru
              </label>
              <input
                type="text"
                required
                value={hospitalName}
                onChange={(e) => setHospitalName(e.target.value)}
                className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Contact Phone (+91)
                </label>
                <input
                  type="text"
                  required
                  value={requesterPhone}
                  onChange={(e) => setRequesterPhone(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Urgency</label>
                <select
                  value={urgency}
                  onChange={(e) => setUrgency(e.target.value)}
                  className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                >
                  <option value="Critical">Critical (Immediate)</option>
                  <option value="Urgent">Urgent (Within 4h)</option>
                  <option value="Standard">Planned Surgery</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white font-bold text-xs"
            >
              {submitting ? "Broadcasting Alert..." : "Broadcast Emergency Blood Request"}
            </button>
          </form>

          {requests.length > 0 && (
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#334155]">
                Live Blood Requests ({requests.length})
              </h3>
              {requests.slice(0, 3).map((r) => (
                <div
                  key={r.id}
                  className="p-2.5 rounded-xl bg-red-50/70 border border-red-200 text-xs flex items-center justify-between gap-2"
                >
                  <div>
                    <span className="font-extrabold text-[#DC2626]">
                      {r.blood_group} ({r.units_needed}u)
                    </span>{" "}
                    · <span className="text-[#0F172A] font-medium">{r.hospital_name}</span>
                    <div className="text-sm text-[#334155] flex items-center gap-1 mt-0.5 tabular-nums">
                      <PhoneCall className="w-3 h-3" />
                      {r.requester_phone} · {r.urgency}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-white border border-red-200 text-xs font-bold text-[#DC2626] shrink-0">
                    Active
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Donation Camps */}
        <section className="lg:col-span-7 rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#0D9488]" />
            <h2 className="text-lg font-bold text-[#0F172A]">
              Upcoming Bengaluru Blood Donation Camps
            </h2>
          </div>

          <div className="space-y-3">
            {camps.map((camp) => (
              <div
                key={camp.id}
                className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-[#0F172A]">{camp.title}</h3>
                  <p className="text-xs font-medium text-[#0D9488]">{camp.organizer}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-[#334155]">
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#0284C7]" />
                      {camp.venue}
                    </span>
                    <span className="tabular-nums">
                      {camp.date} · {camp.time_range}
                    </span>
                  </div>
                  <div className="text-sm text-[#334155] flex items-center gap-1 pt-0.5 tabular-nums">
                    <Users className="w-3.5 h-3.5 text-[#10B981]" />
                    <span>{camp.registered_count} Bengaluru donors registered</span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={campUpdatingId === camp.id}
                  onClick={() => handleCampToggle(camp.id)}
                  className={`shrink-0 px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                    camp.is_registered
                      ? "bg-[#10B981] text-white border-[#10B981]"
                      : "bg-white hover:bg-teal-50 text-[#0D9488] border-teal-200"
                  }`}
                >
                  {camp.is_registered ? "Registered ✓ (Cancel)" : "Register to Donate"}
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
