"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  FileCheck2,
  Minus,
  Pill,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
} from "lucide-react";
import { api } from "@/lib/api";
import { Medicine, Patient, PharmacyOrder, Prescription } from "@/lib/types";

interface PharmacyModuleProps {
  patient: Patient | null;
  medicines: Medicine[];
  prescriptions: Prescription[];
  orders: PharmacyOrder[];
  preselectedPrescription: Prescription | null;
  onOrderPlaced: () => Promise<void>;
}

interface CartItem {
  medicine: Medicine;
  qty: number;
}

export function PharmacyModule({
  patient,
  medicines,
  prescriptions,
  orders,
  preselectedPrescription,
  onOrderPlaced,
}: PharmacyModuleProps) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [selectedRxId, setSelectedRxId] = useState<number | null>(
    preselectedPrescription?.id || null
  );
  const [address, setAddress] = useState(
    patient?.address || "Flat 402, Palm Grove Residency, Indiranagar, Bengaluru 560038"
  );
  const [placing, setPlacing] = useState(false);
  const [orderNotice, setOrderNotice] = useState("");

  useEffect(() => {
    if (preselectedPrescription) {
      loadPrescriptionToCart(preselectedPrescription);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [preselectedPrescription]);

  function loadPrescriptionToCart(rx: Prescription) {
    setSelectedRxId(rx.id);
    const matchedItems: CartItem[] = [];
    for (const item of rx.items) {
      const found = medicines.find(
        (m) =>
          m.name.toLowerCase().includes(item.medicine_name.toLowerCase().split(" ")[0]) ||
          item.medicine_name.toLowerCase().includes(m.name.toLowerCase().split(" ")[0])
      );
      if (found) {
        matchedItems.push({ medicine: found, qty: 1 });
      }
    }
    if (matchedItems.length > 0) {
      setCart(matchedItems);
      setOrderNotice(
        `Auto-filled ${matchedItems.length} medicine(s) from E-Prescription #${rx.id} (${rx.doctor_name}).`
      );
    }
  }

  function addToCart(med: Medicine) {
    setOrderNotice("");
    setCart((prev) => {
      const existing = prev.find((c) => c.medicine.id === med.id);
      if (existing) {
        return prev.map((c) => (c.medicine.id === med.id ? { ...c, qty: c.qty + 1 } : c));
      }
      return [...prev, { medicine: med, qty: 1 }];
    });
  }

  function updateQty(medId: number, delta: number) {
    setCart((prev) =>
      prev
        .map((c) => (c.medicine.id === medId ? { ...c, qty: c.qty + delta } : c))
        .filter((c) => c.qty > 0)
    );
  }

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(medicines.map((m) => m.category)))],
    [medicines]
  );

  const filteredMeds = useMemo(() => {
    return medicines.filter((m) => {
      if (category !== "All" && m.category !== category) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!m.name.toLowerCase().includes(q) && !m.generic_name.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [medicines, category, search]);

  const subtotal = cart.reduce((sum, c) => sum + c.medicine.price_inr * c.qty, 0);

  async function handleCheckout() {
    if (cart.length === 0) return;
    setPlacing(true);
    setOrderNotice("");
    try {
      const order = await api.createOrder({
        patient_id: patient?.id || 1,
        prescription_id: selectedRxId,
        items: cart.map((c) => ({
          medicine_id: c.medicine.id,
          name: c.medicine.name,
          qty: c.qty,
          price_inr: c.medicine.price_inr,
        })),
        delivery_address: address,
      });
      setCart([]);
      setSelectedRxId(null);
      setOrderNotice(
        `Order #${order.id} confirmed for ₹${order.total_inr.toFixed(2)}! Express Bengaluru dispatch within 45 mins.`
      );
      await onOrderPlaced();
    } finally {
      setPlacing(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header + E-Prescription Auto-Fill Bar */}
      <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">CareSync Online Pharmacy (INR)</h1>
            <p className="text-sm text-[#334155]">
              Genuine medicines delivered across Bengaluru in 45 mins · Auto-fill directly from your E-Prescriptions.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#334155] flex items-center gap-1">
              <FileCheck2 className="w-4 h-4 text-[#0D9488]" />
              Upload / Select E-Rx:
            </span>
            {prescriptions.map((rx) => (
              <button
                key={rx.id}
                type="button"
                onClick={() => loadPrescriptionToCart(rx)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  selectedRxId === rx.id
                    ? "bg-[#0D9488] text-white border-[#0D9488]"
                    : "bg-teal-50 text-[#0D9488] border-teal-200 hover:bg-teal-100"
                }`}
              >
                E-Rx #{rx.id}: {rx.diagnosis.slice(0, 24)}...
              </button>
            ))}
          </div>
        </div>

        {orderNotice && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0" />
            <span>{orderNotice}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="w-4 h-4 text-[#334155] absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search brand or salt (e.g. Dolo 650, Telmisartan, Pantoprazole)..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs text-[#0F172A]"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs text-[#0F172A]"
          >
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat === "All" ? "All Categories" : cat}
              </option>
            ))}
          </select>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Catalog */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filteredMeds.map((med) => (
            <div
              key={med.id}
              className="rounded-2xl bg-white border border-[#E2E8F0] p-4 shadow-sm flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded bg-[#F8FAFC] border border-[#E2E8F0] text-[#334155]">
                    {med.category}
                  </span>
                  {med.requires_rx && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-sky-50 text-[#0284C7] border border-sky-200">
                      Rx Required
                    </span>
                  )}
                </div>
                <h3 className="text-sm font-bold text-[#0F172A]">{med.name}</h3>
                <p className="text-sm text-[#334155]">{med.generic_name}</p>
                <p className="text-sm text-[#334155]">
                  {med.pack_size} · {med.manufacturer}
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-[#E2E8F0]">
                <div className="tabular-nums">
                  <span className="text-base font-extrabold text-[#0F172A]">
                    ₹{med.price_inr.toFixed(0)}
                  </span>
                  <span className="text-sm text-[#334155] line-through ml-1.5">
                    ₹{med.mrp_inr.toFixed(0)}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => addToCart(med)}
                  className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Cart & Orders Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#0D9488]" />
                <h2 className="text-lg font-bold text-[#0F172A]">Your Cart</h2>
              </div>
              <span className="text-xs font-bold text-[#0D9488] tabular-nums">
                {cart.reduce((s, c) => s + c.qty, 0)} items
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="p-5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-center text-sm text-[#334155]">
                Cart is empty. Add medicines or select an E-Prescription above to auto-fill.
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((c) => (
                  <div
                    key={c.medicine.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-[#0F172A] truncate">
                        {c.medicine.name}
                      </div>
                      <div className="text-sm text-[#334155] tabular-nums">
                        ₹{c.medicine.price_inr} × {c.qty} = ₹
                        {(c.medicine.price_inr * c.qty).toFixed(0)}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateQty(c.medicine.id, -1)}
                        className="p-1 rounded bg-white border border-[#E2E8F0]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-bold px-1.5 tabular-nums">{c.qty}</span>
                      <button
                        type="button"
                        onClick={() => updateQty(c.medicine.id, 1)}
                        className="p-1 rounded bg-white border border-[#E2E8F0]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => updateQty(c.medicine.id, -c.qty)}
                        className="p-1 text-[#DC2626]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">
                    Bengaluru Delivery Address
                  </label>
                  <textarea
                    rows={2}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs text-[#0F172A]"
                  />
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-sm font-bold">
                  <span>Total Payable (Incl. GST)</span>
                  <span className="text-lg text-[#0D9488] tabular-nums">
                    ₹{subtotal.toFixed(2)}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={placing}
                  onClick={handleCheckout}
                  className="w-full py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0F766E] text-white font-bold text-xs"
                >
                  {placing ? "Placing Order..." : `Place Order · ₹${subtotal.toFixed(0)}`}
                </button>
              </div>
            )}
          </section>

          {orders.length > 0 && (
            <section className="rounded-2xl bg-white border border-[#E2E8F0] p-5 shadow-sm space-y-3">
              <div className="flex items-center gap-2">
                <Pill className="w-4 h-4 text-[#0284C7]" />
                <h3 className="text-sm font-bold text-[#0F172A]">Recent Orders</h3>
              </div>
              {orders.map((ord) => (
                <div
                  key={ord.id}
                  className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-bold text-[#0F172A]">
                    <span>Order #{ord.id}</span>
                    <span className="text-[#0D9488] tabular-nums">₹{ord.total_inr.toFixed(2)}</span>
                  </div>
                  <div className="text-[#10B981] font-semibold">{ord.status}</div>
                </div>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
