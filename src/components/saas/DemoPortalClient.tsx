"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  IndianRupee,
  KeyRound,
  Lock,
  MessageCircle,
  Phone,
  School,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  User,
  UserCheck,
  Users,
} from "lucide-react";
import { ScrollReveal } from "@/components/marketing/MotionPrimitives";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const DEMO_ROLES = [
  {
    email: "admin@sunrise.com",
    title: "Principal / School Admin",
    badge: "Full Campus ERP",
    desc: "Command Center, admissions CRM, staff & HR, fee structures, report cards, and RBAC.",
    highlights: ["YTD Collections & Analytics", "Bulk Excel Import", "School Branding & Roles"],
    icon: ShieldCheck,
    color: "from-red-600 to-rose-700",
  },
  {
    email: "teacher@sunrise.com",
    title: "Teacher / Faculty",
    badge: "Academic Workflow",
    desc: "30-second daily attendance, timetable, homework grading, AI Co-Pilot, and marks entry.",
    highlights: ["30s Class Attendance", "Bulk Marks Entry", "AI Lesson & Paper Builder"],
    icon: UserCheck,
    color: "from-indigo-600 to-blue-700",
  },
  {
    email: "student@sunrise.com",
    title: "Student Portal",
    badge: "Student Experience",
    desc: "Timetable, attendance %, CBT online exams, NEP report cards, library, and Digital ID.",
    highlights: ["Digital QR ID Card", "Printable Report Card", "Online CBT Quizzes"],
    icon: GraduationCap,
    color: "from-emerald-600 to-teal-700",
  },
  {
    email: "accountant@sunrise.com",
    title: "Accountant / Fee Desk",
    badge: "Finance & Daybook",
    desc: "Live fee collections, pending dues, counter day-book, concessions, and staff payroll.",
    highlights: ["Daily Collection Daybook", "Scholarships & Concessions", "Payslips & Expenses"],
    icon: IndianRupee,
    color: "from-amber-600 to-orange-700",
  },
  {
    email: "warden@sunrise.com",
    title: "Hostel Warden",
    badge: "Hostel & Outpass",
    desc: "Hostel block room & bed allocation and student QR gate pass / outpass approvals.",
    highlights: ["Approve / Reject Outpass", "Room & Bed Occupancy", "Hostel Roll Call"],
    icon: Building2,
    color: "from-purple-600 to-violet-700",
  },
  {
    email: "parent@sunrise.com",
    title: "Parent / Guardian",
    badge: "Parent Transparency",
    desc: "Multi-child switcher, Razorpay/UPI fee checkout, PTM booking, and gate pass requests.",
    highlights: ["1-Click Fee Receipts", "Attendance & Results", "PTM & Teacher Inbox"],
    icon: Users,
    color: "from-sky-600 to-cyan-700",
  },
  {
    email: "gatekeeper@sunrise.com",
    title: "Gatekeeper / Security",
    badge: "Campus Gate Control",
    desc: "Live QR gate pass scanner, visitor entry logs, and check-out / check-in verification.",
    highlights: ["QR Pass Verification", "Mark Exit / Return Time", "Visitor Gate Log"],
    icon: ShieldAlert,
    color: "from-slate-700 to-slate-900",
  },
];

interface DemoPortalClientProps {
  initialUnlocked?: boolean;
  requiresAccessCode?: boolean;
  bookDemoUrl?: string;
  rootUrl?: string;
}

export function DemoPortalClient({
  initialUnlocked = false,
  requiresAccessCode = false,
  bookDemoUrl = "/book-demo",
  rootUrl = "https://campuscore.website",
}: DemoPortalClientProps) {
  const [unlocked, setUnlocked] = useState(initialUnlocked);
  const [autoUnlocking, setAutoUnlocking] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [loadingEmail, setLoadingEmail] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [highlightForm, setHighlightForm] = useState(false);

  const [fullName, setFullName] = useState("");
  const [schoolName, setSchoolName] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);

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
          turnstileToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.unlocked) {
        setError(data.error ?? "Unable to unlock sandbox. Please check your details.");
        setTurnstileReset((n) => n + 1);
        return;
      }
      setTurnstileToken("");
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

  function scrollToUnlock() {
    const el = document.getElementById("unlock-sandbox-card");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightForm(true);
      setTimeout(() => setHighlightForm(false), 1800);
    }
  }

  const whatsappAccessCodeUrl = `https://wa.me/917688899205?text=${encodeURIComponent(
    `Hi CampusCore team, please share the Live Demo Access Code for ${schoolName.trim() || "our school"}${fullName.trim() ? ` (${fullName.trim()})` : ""}.`
  )}`;

  return (
    <div>
      {/* Dark Premium Hero + Unlock Gate */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white py-12 sm:py-16">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 -left-16 h-96 w-96 rounded-full bg-red-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          {/* Left Hero Pitch */}
          <div className="lg:col-span-6 space-y-6 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> Sunrise Public School · Live Demo Tenant
            </span>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Test All 7 School ERP Portals{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-rose-300 to-amber-200">
                Live in 1 Click
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
              Explore real database-backed Attendance, Fee Daybook, Report Cards, Hostel Outpass, and Gatekeeper QR verification inside{" "}
              <span className="font-mono text-white font-semibold">sunrise.campuscore.website</span>.
            </p>

            <div className="grid gap-2.5 sm:grid-cols-2 text-xs text-slate-200">
              <div className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>24-Hour Unlocked Role Switching</span>
              </div>
              <div className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                <span>Pre-Loaded Indian School Sample Data</span>
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 shadow-2xl max-w-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/hero-campus.jpg"
                alt="Sunrise Public School CampusCore Live Demo Environment"
                loading="lazy"
                decoding="async"
                className="h-44 sm:h-52 w-full rounded-xl object-cover"
              />
            </div>

            <p className="text-[11px] text-slate-400">
              Note: Sandbox sample data resets periodically. Please do not enter real student Aadhaar or live bank credentials.
            </p>
          </div>

          {/* Right Card: Unlock Gate OR Unlocked Status Box */}
          <div className="lg:col-span-6" id="unlock-sandbox-card">
            {error && (
              <div className="mb-4 rounded-xl border border-red-400/50 bg-red-950/80 px-4 py-3 text-xs sm:text-sm font-medium text-red-100">
                {error}
              </div>
            )}

            {!unlocked ? (
              <div
                className={`rounded-3xl border bg-white p-6 sm:p-8 text-slate-900 shadow-2xl transition-all duration-300 ${
                  highlightForm ? "border-red-500 ring-4 ring-red-500/30" : "border-white/20"
                }`}
              >
                <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-600 border border-red-100">
                    <Lock className="h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Unlock 24-Hour Live Sandbox</h2>
                    <p className="text-xs text-slate-500">
                      Quick 10-second verification to switch across all 7 portals below.
                    </p>
                  </div>
                </div>

                {autoUnlocking ? (
                  <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm font-medium text-slate-600">
                    Verifying your demo access link...
                  </div>
                ) : (
                  <form onSubmit={handleUnlockSubmit} className="mt-5 space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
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
                          10-Digit Mobile *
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
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-semibold text-slate-700">
                          Access Code {requiresAccessCode ? "*" : "(Optional)"}
                        </label>
                        <a
                          href={whatsappAccessCodeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 hover:underline"
                        >
                          <MessageCircle className="h-3 w-3" /> Get Code on WhatsApp
                        </a>
                      </div>
                      <div className="relative">
                        <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          required={requiresAccessCode}
                          value={code}
                          onChange={(e) => setCode(e.target.value)}
                          placeholder={
                            requiresAccessCode
                              ? "Enter sandbox access code"
                              : "Leave blank or enter code if shared"
                          }
                          className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                        />
                      </div>
                    </div>

                    <TurnstileWidget
                      action="demo-unlock"
                      onToken={handleTurnstileToken}
                      resetCounter={turnstileReset}
                    />

                    <button
                      type="submit"
                      disabled={unlocking}
                      className="glass-btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
                    >
                      <Sparkles className="h-4 w-4" />
                      {unlocking ? "Unlocking Sandbox..." : "Unlock All 7 Portals Instantly"}
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-slate-500">
                      <span>Prefer a guided walkthrough?</span>
                      <a
                        href={bookDemoUrl}
                        className="font-semibold text-red-600 hover:underline"
                      >
                        Schedule Private School Demo →
                      </a>
                    </div>
                  </form>
                )}
              </div>
            ) : (
              <div className="rounded-3xl border border-emerald-400/30 bg-white/10 backdrop-blur-xl p-7 sm:p-8 space-y-5 shadow-2xl">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3.5 py-1 text-xs font-semibold text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Sandbox Unlocked for 24 Hours
                </div>
                <h2 className="text-2xl font-bold text-white">
                  Pick Any Role Portal Below to Launch Instantly
                </h2>
                <p className="text-sm text-slate-300 leading-relaxed">
                  You are verified on <span className="font-mono text-white">sunrise.campuscore.website</span>. Click any card below to log in without typing passwords, or switch roles anytime by returning here.
                </p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <a
                    href="#role-portals-grid"
                    className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white"
                  >
                    Choose a Role Below <ArrowRight className="h-4 w-4" />
                  </a>
                  <a
                    href="https://sunrise.campuscore.website/login"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-btn inline-flex items-center gap-2 rounded-xl px-4 py-3 text-xs font-semibold text-white"
                  >
                    Manual Login Page <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 7-Role Portals Preview & Launcher Grid */}
      <section id="role-portals-grid" className="py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-red-600">
                7 Dedicated Dashboards
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                {unlocked
                  ? "Click Any Portal to Enter Live Workspace"
                  : "Preview What You Will Explore Inside"}
              </h2>
            </div>
            {!unlocked && (
              <button
                type="button"
                onClick={scrollToUnlock}
                className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-3.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" /> Unlock Above to Launch Portals
              </button>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {DEMO_ROLES.map((r, idx) => {
              const Icon = r.icon;
              const isBusy = loadingEmail === r.email;
              return (
                <ScrollReveal key={r.email} delayMs={idx * 60}>
                  <div className="premium-card h-full flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div
                          className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${r.color} text-white shadow-sm`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700">
                          {r.badge}
                        </span>
                      </div>

                      <h3 className="mt-4 text-lg font-bold text-slate-900">{r.title}</h3>
                      <p className="mt-0.5 text-xs font-mono text-slate-500">{r.email}</p>
                      <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                        {r.desc}
                      </p>

                      <ul className="mt-4 space-y-1.5 pt-3 border-t border-slate-100">
                        {r.highlights.map((h) => (
                          <li key={h} className="flex items-center gap-2 text-xs text-slate-700">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {unlocked ? (
                      <button
                        type="button"
                        disabled={Boolean(loadingEmail)}
                        onClick={() => launchDemo(r.email)}
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        <Sparkles className="h-4 w-4" />
                        {isBusy ? "Launching Sandbox..." : "1-Click Instant Login"}
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={scrollToUnlock}
                        className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 hover:border-red-300 hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        Unlock Above to Launch {r.title.split(" / ")[0]}
                      </button>
                    )}
                  </div>
                </ScrollReveal>
              );
            })}
          </div>

          {/* Bottom Guided Walkthrough CTA */}
          <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 p-7 sm:p-9 text-white flex flex-wrap items-center justify-between gap-6 shadow-xl">
            <div className="space-y-1.5 max-w-2xl">
              <p className="text-lg sm:text-xl font-bold">
                Want a Private Portal Branded With Your Own School Logo?
              </p>
              <p className="text-xs sm:text-sm text-slate-300">
                Book a free 15-minute principal walkthrough — we can provision your custom{" "}
                <span className="font-mono text-white">yourschool.campuscore.website</span> trial portal in minutes.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={bookDemoUrl}
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold text-white"
              >
                Book Free School Demo <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href={`${rootUrl}/pricing`}
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-xs sm:text-sm font-semibold text-white"
              >
                View INR Pricing
              </a>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
