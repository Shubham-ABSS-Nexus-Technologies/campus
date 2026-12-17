"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  GraduationCap,
  IndianRupee,
  ShieldCheck,
  Sparkles,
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
];

export function DemoPortalClient() {
  const [loadingEmail, setLoadingEmail] = useState<string | null>(null);
  const [error, setError] = useState("");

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

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-slate-900 px-6 py-5 text-white">
        <div>
          <p className="text-sm font-bold">Want a personalized walkthrough for your institution?</p>
          <p className="text-xs text-slate-300 mt-0.5">
            Schedule a live onboarding session or request a custom subdomain for your school or college.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="https://sunrise.campuscore.website/login"
            className="rounded-lg border border-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            Manual Login Page
          </Link>
          <Link
            href="/book-demo"
            className="rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-500"
          >
            Book Live Demo
          </Link>
        </div>
      </div>
    </div>
  );
}
