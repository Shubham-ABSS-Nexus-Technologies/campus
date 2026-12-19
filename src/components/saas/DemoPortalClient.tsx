"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  IndianRupee,
  KeyRound,
  Lock,
  Phone,
  School,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  Users,
} from "lucide-react";

const DEMO_ROLES = [
  {
    email: "admin@sunrise.com",
    title: "Principal / School Admin",
    badge: "Full Campus ERP",
    desc: "Command Center, admissions, staff & HR, fee structures, exams, and RBAC settings.",
    icon: ShieldCheck,
    color: "from-red-600 to-rose-700",
  },
  {
    email: "teacher@sunrise.com",
    title: "Teacher / Faculty",
    badge: "Academic Workflow",
    desc: "30-second attendance, timetable, homework, assignment grading, and marks entry.",
    icon: UserCheck,
    color: "from-indigo-600 to-blue-700",
  },
  {
    email: "student@sunrise.com",
    title: "Student Portal",
    badge: "Student Experience",
    desc: "Timetable, attendance %, online exams, report cards, library, and fee receipts.",
    icon: GraduationCap,
    color: "from-emerald-600 to-teal-700",
  },
  {
    email: "accountant@sunrise.com",
    title: "Accountant / Fee Desk",
    badge: "Finance & Tally",
    desc: "Live YTD collections, pending dues, receipt generation, and Tally export.",
    icon: IndianRupee,
    color: "from-amber-600 to-orange-700",
  },
  {
    email: "warden@sunrise.com",
    title: "Hostel Warden",
    badge: "Hostel & Gate Pass",
    desc: "Room & bed allocations, hostel roll call, and student QR gate pass approvals.",
    icon: Building2,
    color: "from-purple-600 to-violet-700",
  },
  {
    email: "parent@sunrise.com",
    title: "Parent / Guardian",
    badge: "Parent Transparency",
    desc: "Multi-child switcher, live bus tracking, fee payment, and leave requests.",
    icon: Users,
    color: "from-sky-600 to-cyan-700",
  },
  {
    email: "gatekeeper@sunrise.com",
    title: "Gatekeeper / Security",
    badge: "Campus Gate Control",
    desc: "Live QR gate pass verification, visitor entry/exit logs, and student pickup checks.",
    icon: ShieldAlert,
    color: "from-slate-700 to-slate-900",
  },
];

interface DemoPortalClientProps {
  initialUnlocked?: boolean;
  requiresAccessCode?: boolean;
  bookDemoUrl?: string;
}

export function DemoPortalClient({
  initialUnlocked = false,
  requiresAccessCode = false,
  bookDemoUrl = "/book-demo",
}: DemoPortalClientProps) {
  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [autoUnlocking, setAutoUnlocking] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [fullName, setFullName] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");

  useEffect(() => {
    if (initialUnlocked) return;
    const params = new URLSearchParams(window.location.search);
    const queryCode = params.get("code")?.trim();
    if (!queryCode) return;

    setCode(queryCode);
    setAutoUnlocking(true);
    fetch("/api/auth/demo-unlock", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ autoLink: true, code: queryCode }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (res.ok && data.unlocked) {
          setUnlocked(true);
          setError("");
        } else {
          setError(data.error ?? "Invalid access code in link.");
        }
      })
      .catch(() => {
        setError("Network error while verifying demo link.");
      })
      .finally(() => {
        setAutoUnlocking(false);
      });
  }, [initialUnlocked]);

  async function handleUnlockSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    const normalizedPhone = phone.replace(/[\s\-+]/g, "").replace(/^91(?=\d{10}$)/, "");
    if (!/^\d{10}$/.test(normalizedPhone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (requiresAccessCode && !code.trim()) {
      setError("Please enter the Demo Access Code.");
      return;
    }

    setUnlocking(true);
    try {
      const res = await fetch("/api/auth/demo-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: fullName.trim(),
          schoolName: schoolName.trim(),
          phone: normalizedPhone,
          code: code.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.unlocked) {
        setError(data.error ?? "Unable to unlock sandbox. Please check your details.");
        return;
      }
      setUnlocked(true);
    } catch {
      setError("Network error while unlocking sandbox.");
    } finally {
      setUnlocking(false);
    }
  }

  async function launchDemo(email: string) {
    setError("");
    setLoadingEmail(email);
    try {
      const res = await fetch("/api/auth/demo-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 403) {
        setUnlocked(false);
        setError(data.error ?? "Demo session expired. Please unlock again.");
        setLoadingEmail(null);
        return;
      }
      if (!res.ok || !data.redirectTo) {
        setError(data.error ?? "Unable to launch demo session.");
        setLoadingEmail(null);
        return;
      }
      window.location.assign(data.redirectTo);
    } catch {
      setError("Network error while launching demo sandbox.");
      setLoadingEmail(null);
    }
  }

  return (
    <div className="space-y-8">
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {!unlocked ? (
        <div className="mx-auto max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600 border border-red-100">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Unlock Live Sandbox</h2>
              <p className="text-xs text-slate-500">
                Enter your details once to access all 7 live ERP portals for 24 hours.
              </p>
            </div>
          </div>

          {autoUnlocking ? (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm font-medium text-slate-600">
              Verifying your demo access link...
            </div>
          ) : (
            <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School / College Name *
                </label>
                <div className="relative">
                  <School className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    value={schoolName}
                    onChange={(e) => setSchoolName(e.target.value)}
                    placeholder="e.g. Delhi Public Academy"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  10-Digit Mobile Number *
                </label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={14}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Access Code {requiresAccessCode ? "*" : "(Optional)"}
                </label>
                <div className="relative">
                  <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    required={requiresAccessCode}
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder="Enter sandbox access code"
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={unlocking}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 transition-colors cursor-pointer"
              >
                <Sparkles className="h-4 w-4" />
                {unlocking ? "Unlocking Sandbox..." : "Unlock 7 Live ERP Portals"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          )}
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              Sandbox unlocked for 24 hours. Click any role below to switch portals instantly.
            </span>
            <span className="font-mono text-[11px] text-emerald-700">sunrise.campuscore.website</span>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {DEMO_ROLES.map((r) => {
              const Icon = r.icon;
              const isBusy = loadingEmail === r.email;
              return (
                <div
                  key={r.email}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:shadow-md"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <div className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${r.color} text-white shadow-sm`}>
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                        {r.badge}
                      </span>
                    </div>
                    <h3 className="mt-4 text-lg font-bold text-slate-900">{r.title}</h3>
                    <p className="mt-1 text-xs font-mono text-slate-500">{r.email}</p>
                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{r.desc}</p>
                  </div>

                  <button
                    type="button"
                    disabled={Boolean(loadingEmail)}
                    onClick={() => launchDemo(r.email)}
                    className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Sparkles className="h-4 w-4" />
                    {isBusy ? "Launching Sandbox..." : "1-Click Instant Login"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-900 px-6 py-5 text-white">
        <div>
          <p className="text-sm font-bold">Want a personalized walkthrough for your institution?</p>
          <p className="text-xs text-slate-300 mt-0.5">
            Schedule a live onboarding session or request a custom subdomain for your school or college.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href="https://sunrise.campuscore.website/login"
            className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            Manual Login Page
          </a>
          <a
            href={bookDemoUrl}
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
          >
            Book Live Demo
          </a>
        </div>
      </div>
    </div>
  );
}
