"use client";

import React from "react";
import {
  Activity,
  Ambulance,
  Database,
  Droplets,
  LogOut,
  Menu,
  Pill,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { AppSection, UserRole } from "@/lib/types";
import { CareSyncLogo } from "./CareSyncLogo";

interface NavbarProps {
  role: UserRole;
  signedInLabel: string;
  onRoleChange: (role: UserRole) => void;
  onLogout: () => void;
  section: AppSection;
  onSectionChange: (section: AppSection) => void;
  onOpenAI: () => void;
  onOpenSOS: () => void;
  onOpenDataManager: () => void;
  activeSOSCount: number;
}

export function Navbar({
  role,
  signedInLabel,
  onRoleChange,
  onLogout,
  section,
  onSectionChange,
  onOpenAI,
  onOpenSOS,
  onOpenDataManager,
  activeSOSCount,
}: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const navItems: { id: AppSection; label: string; icon: React.ReactNode }[] = [
    { id: "dashboard", label: "Dashboard", icon: <Activity className="w-4 h-4" /> },
    { id: "doctors", label: "Find Doctors", icon: <Stethoscope className="w-4 h-4" /> },
    { id: "pharmacy", label: "Pharmacy", icon: <Pill className="w-4 h-4" /> },
    { id: "blood-bank", label: "Blood Bank", icon: <Droplets className="w-4 h-4" /> },
    { id: "insurance", label: "Schemes & ABHA", icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  const roles: { id: UserRole; label: string; icon: React.ReactNode }[] = [
    { id: "patient", label: "Patient", icon: <User className="w-4 h-4" /> },
    { id: "doctor", label: "Doctor", icon: <Stethoscope className="w-4 h-4" /> },
    { id: "driver", label: "Ambulance", icon: <Ambulance className="w-4 h-4" /> },
  ];

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E2E8F0] no-print">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="h-[72px] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onSectionChange("dashboard")}
            className="text-left focus:outline-none shrink-0"
          >
            <CareSyncLogo />
          </button>

          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSectionChange(item.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold transition-colors ${
                    active
                      ? "bg-teal-50 text-[#0D9488] border border-teal-200"
                      : "text-[#334155] hover:text-[#0F172A] hover:bg-[#F8FAFC]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              className="hidden md:flex items-center bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0]"
              aria-label="Role Switcher"
            >
              {roles.map((r) => {
                const isSelected = role === r.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      onRoleChange(r.id);
                      onSectionChange("dashboard");
                    }}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      isSelected
                        ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                        : "text-[#334155] hover:text-[#0F172A]"
                    }`}
                  >
                    {r.icon}
                    <span>{r.label}</span>
                    {r.id === "driver" && activeSOSCount > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[11px] bg-[#DC2626] text-white tabular-nums">
                        {activeSOSCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onOpenDataManager}
              className="hidden sm:flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:bg-slate-100 text-[#334155] text-xs font-bold transition-colors"
              title="Manage or Reset Demo Data"
            >
              <Database className="w-3.5 h-3.5 text-[#0D9488]" />
              <span className="hidden 2xl:inline">Manage / Reset Data</span>
              <span className="2xl:hidden">Data</span>
            </button>

            <button
              type="button"
              onClick={onOpenAI}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 text-[#0284C7] border border-sky-200 text-xs sm:text-sm font-bold transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              <span className="hidden sm:inline">AI</span>
            </button>

            <button
              type="button"
              onClick={onOpenSOS}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] hover:bg-red-700 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white"></span>
              </span>
              <span>SOS</span>
            </button>

            {/* Logged-in User Name • Role Pill + Switch / Logout */}
            <div className="hidden sm:flex items-center gap-1.5 pl-1">
              <span
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold border truncate max-w-[170px] ${
                  role === "doctor"
                    ? "bg-sky-50 text-[#0284C7] border-sky-200"
                    : role === "driver"
                    ? "bg-red-50 text-[#DC2626] border-red-200"
                    : "bg-teal-50 text-[#0D9488] border-teal-200"
                }`}
                title={signedInLabel}
              >
                {signedInLabel}
              </span>
              <button
                type="button"
                onClick={onLogout}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-[#CBD5E1] bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-xs font-bold shrink-0"
              >
                <LogOut className="w-3.5 h-3.5 text-[#475569]" />
                <span>Switch / Logout</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-[#CBD5E1] text-[#0F172A]"
              aria-label="Toggle Menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="lg:hidden py-4 border-t border-[#E2E8F0] space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-[#334155] px-1">
              <span>Signed in: {signedInLabel}</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenDataManager();
                  }}
                  className="text-[#0D9488] font-bold"
                >
                  Manage / Reset Data
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onLogout();
                  }}
                  className="text-[#0284C7] font-bold"
                >
                  Role Login Screen
                </button>
              </div>
            </div>
            <div className="flex items-center gap-1.5 bg-[#F8FAFC] p-1 rounded-xl border border-[#E2E8F0]">
              {roles.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => {
                    onRoleChange(r.id);
                    onSectionChange("dashboard");
                    setMobileMenuOpen(false);
                  }}
                  className={`flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg text-sm font-bold ${
                    role === r.id
                      ? "bg-white text-[#0D9488] shadow-sm border border-[#E2E8F0]"
                      : "text-[#334155]"
                  }`}
                >
                  {r.icon}
                  <span>{r.label}</span>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSectionChange(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold border ${
                    section === item.id
                      ? "bg-teal-50 text-[#0D9488] border-teal-200"
                      : "bg-white text-[#334155] border-[#E2E8F0]"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
