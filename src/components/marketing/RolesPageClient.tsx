"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  IndianRupee,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { ScrollReveal } from "./MotionPrimitives";

interface RoleShowcaseItem {
  key: string;
  tagline: string;
  title: string;
  desc: string;
  image: string;
  imageAlt: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  chips: string[];
  bullets: string[];
  highlights: Array<{ label: string; value: string }>;
}

const ROLES_SHOWCASE: RoleShowcaseItem[] = [
  {
    key: "School Admin",
    tagline: "Command & Governance",
    title: "Principal & School Admin Command Center",
    desc: "Manage admissions, classes, staff, fees, and compliance from your own branded subdomain (yourschool.campuscore.website).",
    image: "/images/marketing/hero-campus.jpg",
    imageAlt: "Principal and administrator reviewing CampusCore portal",
    icon: ShieldCheck,
    color: "from-red-600 to-rose-700",
    chips: ["2,000-Row Excel Import", "Academic Rollover", "QR Certificates", "Audit Logs"],
    bullets: [
      "Onboard thousands of students & staff in minutes from formatted Excel files",
      "1-Click Academic Year Rollover & Alumni Network graduation",
      "Issue QR-verified TC, Bonafide & Character certificates in seconds",
      "Full oversight of fee collections, attendance & staff leaves",
    ],
    highlights: [
      { label: "Excel Onboarding", value: "Up to 2,000 Rows" },
      { label: "Custom Branding", value: "Logo + Campus BG" },
    ],
  },
  {
    key: "Accountant",
    tagline: "Zero-Leakage Finance",
    title: "Fee Desk, Concessions & Accountant Daybook",
    desc: "Replace manual fee registers with automated class-wise fee heads, scholarship concessions, UPI checkout, and balanced daily Daybooks.",
    image: "/images/marketing/home/home-accountant.jpg",
    imageAlt: "School accountant managing fee counter and Daybook",
    icon: IndianRupee,
    color: "from-amber-600 to-orange-700",
    chips: ["Counter Cash / UPI", "Scholarships", "Daily Daybook", "CSV Export"],
    bullets: [
      "Fee Concessions & sibling scholarships tracked with approval history",
      "Accept UPI, Cards, Cash & Cheque with instant PDF & email receipts",
      "Daily Counter Collection Daybook with 1-click Excel/CSV reconciliation",
      "Track pending dues cleanly and send automated payment reminders",
    ],
    highlights: [
      { label: "Payment Modes", value: "UPI, Cash & Cheque" },
      { label: "Receipts", value: "Auto PDF + Email" },
    ],
  },
  {
    key: "Teacher",
    tagline: "30-Sec Classroom Flow",
    title: "Attendance, Homework & Bulk Marks Suite",
    desc: "Save teachers 6+ hours every week with fast mobile & tablet workflows for daily attendance, timetables, assignments, and exam marks.",
    image: "/images/marketing/roles-classroom.jpg",
    imageAlt: "Teacher marking digital attendance in Indian classroom",
    icon: UserCheck,
    color: "from-indigo-600 to-blue-700",
    chips: ["1-Tap Attendance", "Weekly Timetable", "Bulk Marks Entry", "Syllabus Notes"],
    bullets: [
      "Mark an entire class Present in 1 tap and trigger instant parent absent alerts",
      "Spreadsheet-style bulk exam marks entry with auto CBSE/ICSE grading",
      "Share study material PDFs & grade student homework online",
      "View personal weekly timetable & approve student leave requests",
    ],
    highlights: [
      { label: "Marking Speed", value: "Under 30 Seconds" },
      { label: "Grading", value: "Auto CBSE / ICSE" },
    ],
  },
  {
    key: "Student",
    tagline: "Digital Campus Life",
    title: "Student Portal, Digital ID & Report Cards",
    desc: "Give students a crisp mobile-first portal for timetables, attendance %, online quizzes, library books, and verified digital ID cards.",
    image: "/images/marketing/home/home-computer-lab.jpg",
    imageAlt: "Indian students taking online quiz in school computer lab",
    icon: GraduationCap,
    color: "from-emerald-600 to-teal-700",
    chips: ["QR Digital ID", "NEP Report Cards", "Online Quizzes", "Library Tracker"],
    bullets: [
      "Verified Digital Student ID Card with public QR authenticity check",
      "Check monthly attendance %, daily timetable & homework deadlines",
      "Download printable NEP 2020 Report Cards & exam admit cards",
      "Track issued library books, bus route & request Bonafide certificates",
    ],
    highlights: [
      { label: "Assessments", value: "Timed MCQ Exams" },
      { label: "Certificates", value: "Self-Service Request" },
    ],
  },
  {
    key: "Parent",
    tagline: "Complete Peace of Mind",
    title: "Transparent Parent Portal & 1-Click Fee Pay",
    desc: "Build parent trust with instant absence alerts, daily homework updates, bus route details, and 1-click UPI fee payments from home.",
    image: "/images/marketing/home/home-fees-upi.jpg",
    imageAlt: "Indian parent paying school fees via UPI at home",
    icon: Users,
    color: "from-sky-600 to-cyan-700",
    chips: ["UPI Fee Checkout", "Absent Alerts", "Bus Route Info", "Gate Pass Request"],
    bullets: [
      "Pay school fees online via UPI/Card & download official receipts anytime",
      "Real-time visibility into daily attendance & teacher remarks",
      "Request early-leave Gate Passes & submit leave applications",
      "Switch between multiple children under a single parent login",
    ],
    highlights: [
      { label: "Fee Payment", value: "24x7 UPI & Card" },
      { label: "Multi-Child", value: "1 Family Login" },
    ],
  },
  {
    key: "Warden",
    tagline: "Residential Campus Control",
    title: "Hostel Room Allocation & Outpass Approvals",
    desc: "Manage residential blocks, room capacities, bed allocations, and student hostel gate pass requests cleanly from one desk.",
    image: "/images/marketing/home/home-hostel.jpg",
    imageAlt: "Clean modern Indian boarding school hostel room",
    icon: Building2,
    color: "from-purple-600 to-violet-700",
    chips: ["Block & Room Matrix", "Bed Occupancy", "Outpass Approvals", "Excel Import"],
    bullets: [
      "Bulk import hostel blocks & rooms via Excel in seconds",
      "Track real-time bed occupancy & vacant slots per block",
      "Approve or reject student/parent hostel outpass requests in 1 click",
      "Keep digital hostel records synced with Gatekeeper verification",
    ],
    highlights: [
      { label: "Pass Workflow", value: "1-Click Approve" },
      { label: "Bed Tracking", value: "Live Occupancy" },
    ],
  },
  {
    key: "Gatekeeper",
    tagline: "Campus Gate Security",
    title: "Live Gate Pass Verification & Visitor Log",
    desc: "Protect your campus with instant QR Gate Pass verification, authorized pickup checks, and digital visitor entry/exit logs.",
    image: "/images/marketing/home/home-gatekeeper.jpg",
    imageAlt: "School security guard checking pass at campus gate",
    icon: ShieldAlert,
    color: "from-slate-700 to-slate-900",
    chips: ["QR Pass Scan", "Exit / Return Time", "Visitor Log", "Anti-Duplicate"],
    bullets: [
      "Verify GP-XXXXXX Gate Pass QR codes before authorizing student exit",
      "Record exact Exit & Return timestamps synced to parents & warden",
      "Log walk-in visitors, parents & delivery entries cleanly",
      "Prevent duplicate or expired gate pass usage automatically",
    ],
    highlights: [
      { label: "Verification", value: "Instant QR Token" },
      { label: "Parent Sync", value: "Real-Time Status" },
    ],
  },
];

export function RolesPageClient() {
  const [activeRole, setActiveRole] = useState(ROLES_SHOWCASE[0]);
  const ActiveIcon = activeRole.icon;

  return (
    <MarketingShell>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-14 sm:py-16">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-20 left-10 h-72 w-72 rounded-full bg-red-600/20 blur-3xl"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-5 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> 7 Role-Based Portals
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              One Platform. Purpose-Built Portals for Every Campus Role.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              From School Admin &amp; Accountant to Teachers, Parents, Students, Wardens, and Gatekeepers—every member sees only what their role needs, protected by strict permissions.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                href="/book-demo"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/features"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Explore All Features
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-2 gap-3 animate-fade-slide-up" style={{ animationDelay: "120ms" }}>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/roles-classroom.jpg"
                alt="Teacher using digital tablet in classroom"
                className="h-40 sm:h-44 w-full object-cover"
              />
            </div>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-accountant.jpg"
                alt="School accountant fee desk"
                className="h-40 sm:h-44 w-full object-cover"
              />
            </div>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-fees-upi.jpg"
                alt="Parent paying school fee online"
                className="h-36 sm:h-40 w-full object-cover"
              />
            </div>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-gatekeeper.jpg"
                alt="Campus security gatekeeper"
                className="h-36 sm:h-40 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 7-Role Deep Dive */}
      <section id="role-explorer" className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Select a Role to Explore Daily Workflows
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every login opens a clean, distraction-free workspace tailored to that person&apos;s responsibilities.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {ROLES_SHOWCASE.map((r) => {
              const Icon = r.icon;
              const isActive = activeRole.key === r.key;
              return (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => setActiveRole(r)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "glass-btn-primary text-white"
                      : "glass-btn-light text-slate-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {r.key}
                </button>
              );
            })}
          </div>

          <div
            key={activeRole.key}
            className="animate-fade-slide-up mx-auto max-w-6xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm grid gap-8 lg:grid-cols-12 items-center"
          >
            <div className="lg:col-span-6 space-y-5">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${activeRole.color} text-white shadow-sm`}
                >
                  <ActiveIcon className="h-5 w-5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-red-600">
                    {activeRole.tagline}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
                    {activeRole.title}
                  </h3>
                </div>
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {activeRole.desc}
              </p>

              <div className="flex flex-wrap gap-2">
                {activeRole.chips.map((chip) => (
                  <span
                    key={chip}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700"
                  >
                    {chip}
                  </span>
                ))}
              </div>

              <div className="space-y-2.5 pt-1">
                {activeRole.bullets.map((b, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>

              <div className="pt-2">
                <Link
                  href="/book-demo"
                  className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-xs sm:text-sm font-semibold text-white"
                >
                  Book {activeRole.key} Walkthrough <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 space-y-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activeRole.image}
                  alt={activeRole.imageAlt}
                  loading="lazy"
                  decoding="async"
                  className="h-64 sm:h-80 w-full object-cover"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {activeRole.highlights.map((h) => (
                  <div
                    key={h.label}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                  >
                    <p className="text-[11px] font-medium text-slate-500">{h.label}</p>
                    <p className="text-sm font-bold text-slate-900 mt-0.5">{h.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* All 7 Roles Visual Overview Cards */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              All 7 Campus Stakeholders at a Glance
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Click any role card below to inspect its workflows above.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {ROLES_SHOWCASE.map((r, idx) => {
              const Icon = r.icon;
              return (
                <ScrollReveal key={r.key} delayMs={(idx % 4) * 70}>
                  <a
                    href="#role-explorer"
                    onClick={() => setActiveRole(r)}
                    className="premium-card group h-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs hover:border-red-300 flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-40 w-full overflow-hidden bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={r.image}
                          alt={r.imageAlt}
                          loading="lazy"
                          decoding="async"
                          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                      <div className="p-5 space-y-2">
                        <div className="flex items-center gap-2">
                          <div
                            className={`flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br ${r.color} text-white`}
                          >
                            <Icon className="h-3.5 w-3.5" />
                          </div>
                          <h3 className="text-sm font-bold text-slate-900 group-hover:text-red-600">
                            {r.key}
                          </h3>
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">
                          {r.desc}
                        </p>
                      </div>
                    </div>
                    <div className="px-5 pb-4">
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                        Inspect portal <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </span>
                    </div>
                  </a>
                </ScrollReveal>
              );
            })}

            {/* 8th Card: RBAC Security Guarantee */}
            <ScrollReveal delayMs={210}>
              <Link
                href="/about"
                className="premium-card group h-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 text-white shadow-xs hover:border-red-400 flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-40 w-full overflow-hidden bg-white">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/images/marketing/about-security.jpg"
                      alt="Role-based security and tenant isolation"
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5 space-y-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-red-600 text-white">
                        <Lock className="h-3.5 w-3.5" />
                      </div>
                      <h3 className="text-sm font-bold text-white">Strict RBAC Privacy</h3>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Teachers cannot access fee ledgers, and parents only view their own ward&apos;s records—enforced at API and database layers.
                    </p>
                  </div>
                </div>
                <div className="px-5 pb-4">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-400">
                    Security Architecture <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            </ScrollReveal>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
