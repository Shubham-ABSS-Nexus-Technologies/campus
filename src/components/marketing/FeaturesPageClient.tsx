"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Bus,
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  Headphones,
  IndianRupee,
  Laptop,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";

type Category = "ALL" | "ADMIN" | "FINANCE" | "ACADEMICS" | "CAMPUS";

interface FeatureSpotlight {
  id: string;
  category: Exclude<Category, "ALL">;
  badge: string;
  title: string;
  subtitle: string;
  image: string;
  imageAlt: string;
  secondaryImage?: string;
  secondaryAlt?: string;
  points: string[];
  mockMetricTitle: string;
  mockStats: Array<{ label: string; value: string; tone?: string }>;
}

const FEATURE_SPOTLIGHTS: FeatureSpotlight[] = [
  {
    id: "white-label",
    category: "ADMIN",
    badge: "White-Label Identity",
    title: "Your Own Branded School Portal & Custom Login Screen",
    subtitle:
      "Parents, students, and staff log in on yourschool.campuscore.website—featuring your school logo, campus photo background, and primary brand colors.",
    image: "/images/marketing/hero-campus.jpg",
    imageAlt: "School principal reviewing CampusCore white-label portal",
    points: [
      "Custom school subdomain (yourschool.campuscore.website) provisioned in 24 hrs",
      "Upload School Logo, Campus Login Background Photo & Brand Color",
      "Zero third-party branding on student digital ID cards and report cards",
      "Optional custom domain CNAME support (e.g. erp.yourschool.in)",
    ],
    mockMetricTitle: "Live Branding Config",
    mockStats: [
      { label: "Subdomain", value: "sunrise.campuscore.website", tone: "text-emerald-400" },
      { label: "Theme Color", value: "#CA112A", tone: "text-red-400" },
      { label: "Login Screen", value: "Logo + Campus BG", tone: "text-sky-400" },
    ],
  },
  {
    id: "excel-import",
    category: "ADMIN",
    badge: "24-Hour Onboarding",
    title: "Unified Bulk Excel Import + Failed Rows Error Report",
    subtitle:
      "Migrate your entire school in minutes. Download formatted .xlsx templates for Students, Staff, Classes, Fees, Library, Hostel & Transport.",
    image: "/images/marketing/features-excel.jpg",
    imageAlt: "Excel spreadsheet flowing into digital school records",
    points: [
      "Upload up to 2,000 rows per Excel (.xlsx / .xls / .csv) batch cleanly",
      "Valid rows save immediately without crashing if one row has a typo",
      "Instant summary: Total Rows, Added (Green), and Failed (Red)",
      "1-Click Download Failed Rows Report (.xlsx) with exact Error Reason column",
    ],
    mockMetricTitle: "Sample Import Output",
    mockStats: [
      { label: "Total Rows", value: "1,420", tone: "text-white" },
      { label: "Saved to DB", value: "1,414", tone: "text-emerald-400" },
      { label: "Failed (.xlsx Ready)", value: "6 Rows", tone: "text-amber-300" },
    ],
  },
  {
    id: "fee-daybook",
    category: "FINANCE",
    badge: "Zero-Leakage Finance",
    title: "UPI Online Fees, Concessions & Accountant Daily Daybook",
    subtitle:
      "Give parents 1-click UPI/Card checkout at home while your school counter records Cash, Cheque & Counter UPI receipts into a balanced Daybook.",
    image: "/images/marketing/home/home-accountant.jpg",
    imageAlt: "School accountant managing fee counter and Daybook",
    secondaryImage: "/images/marketing/home/home-fees-upi.jpg",
    secondaryAlt: "Indian parent paying school fees via UPI smartphone",
    points: [
      "Automated class-wise fee invoices + sibling & scholarship concessions",
      "Razorpay UPI/Card online payment with instant email & PDF receipt",
      "Offline Counter Desk (Cash / Cheque / Counter UPI) with reference tracking",
      "Daily Accountant Daybook with 1-click Excel/CSV financial export",
    ],
    mockMetricTitle: "Accountant Daybook Today",
    mockStats: [
      { label: "UPI + Online", value: "₹1,82,000", tone: "text-emerald-400" },
      { label: "Counter Cash/UPI", value: "₹66,500", tone: "text-sky-400" },
      { label: "Concessions", value: "₹14,000", tone: "text-amber-300" },
    ],
  },
  {
    id: "attendance-classroom",
    category: "ACADEMICS",
    badge: "30-Sec Classroom Flow",
    title: "Instant Attendance, Timetable & Study Material Vault",
    subtitle:
      "Replace paper attendance registers with fast mobile & tablet workflows. Notify parents automatically when a student is marked absent.",
    image: "/images/marketing/roles-classroom.jpg",
    imageAlt: "Teacher marking digital attendance in classroom",
    points: [
      "Mark entire class Present in 1 tap and toggle Absent/Late exceptions",
      "Clash-free weekly timetable builder with teacher conflict detection",
      "Share syllabus PDFs, notes & grade homework submissions online",
      "Track student & teacher leave requests with instant approval status",
    ],
    mockMetricTitle: "Today's Academic Pulse",
    mockStats: [
      { label: "Attendance Rate", value: "96.4%", tone: "text-emerald-400" },
      { label: "Absent Alerts", value: "38 Sent", tone: "text-sky-400" },
      { label: "Classes Logged", value: "100%", tone: "text-amber-300" },
    ],
  },
  {
    id: "exams-certificates",
    category: "ACADEMICS",
    badge: "Exams, CBT & Certificates",
    title: "NEP 2020 Report Cards, Online MCQ Exams & QR Certificates",
    subtitle:
      "Publish error-free marksheets, conduct timed computer-lab CBT quizzes, and issue verifiable Transfer, Bonafide & Character certificates.",
    image: "/images/marketing/home/home-report-card.jpg",
    imageAlt: "Principal reviewing student NEP 2020 report card",
    secondaryImage: "/images/marketing/home/home-computer-lab.jpg",
    secondaryAlt: "Students taking online CBT exam in school computer lab",
    points: [
      "Spreadsheet-style bulk marks entry with automatic CBSE/ICSE grading (A1–E)",
      "Print-ready Report Cards & College SGPA/CGPA transcripts",
      "Timed Online MCQ Quizzes with auto-grading & live countdown timer",
      "Official TC, Bonafide & Character certificates with public QR verification",
    ],
    mockMetricTitle: "Assessment & Verification",
    mockStats: [
      { label: "Report Cards", value: "1-Click PDF", tone: "text-emerald-400" },
      { label: "MCQ Grading", value: "Instant Auto", tone: "text-sky-400" },
      { label: "QR Certificates", value: "Tamper-Proof", tone: "text-amber-300" },
    ],
  },
  {
    id: "campus-ops",
    category: "CAMPUS",
    badge: "Library, Bus, Hostel & Gate",
    title: "Complete Campus Safety, Hostel, Library & Transport Desk",
    subtitle:
      "Connect every physical checkpoint on campus—from morning school bus routes and library circulation to hostel outpasses and gate QR verification.",
    image: "/images/marketing/home/home-transport-bus.jpg",
    imageAlt: "School bus arriving at school campus gate",
    secondaryImage: "/images/marketing/home/home-gatekeeper.jpg",
    secondaryAlt: "School gatekeeper verifying visitor and student pass",
    points: [
      "Bus route fleet directory with driver contact, vehicle number & stop timings",
      "ISBN library catalog, issue/return tracker & ₹10/day auto fine calculation",
      "Hostel block/room bed allocation + digital student outpass workflow",
      "Gatekeeper live GP-XXXXXX QR pass verification with Exit/Return timestamps",
    ],
    mockMetricTitle: "Live Campus Operations",
    mockStats: [
      { label: "Active Bus Routes", value: "14 Buses", tone: "text-emerald-400" },
      { label: "Gate Passes", value: "QR Verified", tone: "text-sky-400" },
      { label: "Library Fines", value: "Auto-Tracked", tone: "text-amber-300" },
    ],
  },
  {
    id: "rollover-security",
    category: "ADMIN",
    badge: "Rollover & Data Vault",
    title: "Academic Year Rollover, Alumni Network & Daily Backups",
    subtitle:
      "Promote classes seamlessly at year-end, keep final-year graduates connected in your Alumni Directory, and protect every byte with AES-256.",
    image: "/images/marketing/about-security.jpg",
    imageAlt: "Cloud security shield protecting encrypted school data",
    secondaryImage: "/images/marketing/home/home-hostel.jpg",
    secondaryAlt: "Clean modern school hostel campus room",
    points: [
      "Batch promote students across academic sessions while keeping historical marks & fees",
      "Auto-graduate senior batches into a searchable Alumni Directory",
      "AES-256-GCM field encryption for Aadhaar, PAN & staff payroll salaries",
      "Strict school_id tenant isolation + immutable audit logs + daily backups",
    ],
    mockMetricTitle: "Security & Rollover Ready",
    mockStats: [
      { label: "Encryption", value: "AES-256-GCM", tone: "text-emerald-400" },
      { label: "Audit Logs", value: "Immutable", tone: "text-sky-400" },
      { label: "Alumni Sync", value: "1-Click", tone: "text-amber-300" },
    ],
  },
];

const EXTRA_MODULES = [
  { icon: Users, label: "Admissions CRM", desc: "Public enquiry form to 1-click enrolled student conversion." },
  { icon: BookOpen, label: "Library Circulation", desc: "ISBN catalog, issue history, due alerts & auto fines." },
  { icon: Building2, label: "Hostel & Mess", desc: "Block & room capacity tracking + warden pass approvals." },
  { icon: QrCode, label: "Digital ID Cards", desc: "Printable & scannable student IDs with live verification." },
  { icon: Bus, label: "Transport Manager", desc: "Route stops, timings, vehicle numbers & student assignment." },
  { icon: Award, label: "Scholarships & Concessions", desc: "Percentage/fixed fee waivers tracked per academic year." },
  { icon: Laptop, label: "AI Academic Co-Pilot", desc: "Generate Bloom's Taxonomy question papers & remarks." },
  { icon: FileCheck2, label: "Staff Payroll & Slips", desc: "Monthly payroll runs with printable employee payslips." },
  { icon: ShieldCheck, label: "25+ Dynamic PBAC Roles", desc: "Customize granular permissions for every campus staff member." },
  { icon: Download, label: "1-Click Data Export", desc: "Download Excel/CSV rosters, daybooks & campus backups anytime." },
  { icon: Lock, label: "Email OTP & 2FA", desc: "Secure password reset & optional 2-factor authentication." },
  { icon: Headphones, label: "Staff Training Included", desc: "Dedicated onboarding for clerks, teachers & accountants." },
];

export function FeaturesPageClient() {
  const [filter, setFilter] = useState<Category>("ALL");

  const visibleSpotlights =
    filter === "ALL"
      ? FEATURE_SPOTLIGHTS
      : FEATURE_SPOTLIGHTS.filter((item) => item.category === filter);

  return (
    <MarketingShell>
      {/* Hero Banner */}
      <section className="bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> Complete School &amp; College ERP Capabilities
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Every Feature Designed for Real Indian School Workflows
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              From white-label login branding and 2,000-row Excel uploads to Counter Fee Daybooks, QR Gate Passes, and NEP 2020 Report Cards—explore what makes CampusCore effortless.
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500"
              >
                Explore Live Sandbox <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3">
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/features-excel.jpg"
                alt="Excel spreadsheet to digital ERP cards"
                className="h-44 sm:h-52 w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-report-card.jpg"
                alt="Principal reviewing report cards"
                className="h-44 sm:h-52 w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-700">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-library.jpg"
                alt="Modern school library"
                className="h-36 sm:h-40 w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-700 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/about-security.jpg"
                alt="Data security architecture"
                className="h-36 sm:h-40 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="border-b border-slate-200 bg-white sticky top-16 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["ALL", "All Features"],
                ["ADMIN", "Onboarding & Admin"],
                ["FINANCE", "Fees & Daybook"],
                ["ACADEMICS", "Academics & Exams"],
                ["CAMPUS", "Library, Bus & Gate"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  filter === key
                    ? "bg-red-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="text-xs font-medium text-slate-500">
            Showing {visibleSpotlights.length} core feature suites
          </span>
        </div>
      </section>

      {/* Alternating Deep-Dive Visual Showcase */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
          {visibleSpotlights.map((item, idx) => {
            const reverse = idx % 2 === 1;
            return (
              <div
                key={item.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs grid gap-8 lg:grid-cols-12 items-center"
              >
                {/* Visual Image + Live Metric Card */}
                <div className={`lg:col-span-6 space-y-4 ${reverse ? "lg:order-2" : ""}`}>
                  {item.secondaryImage ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.imageAlt}
                          className="h-52 sm:h-60 w-full object-cover"
                        />
                      </div>
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.secondaryImage}
                          alt={item.secondaryAlt ?? item.title}
                          className="h-52 sm:h-60 w-full object-cover"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt={item.imageAlt}
                        className="h-60 sm:h-72 w-full object-cover"
                      />
                    </div>
                  )}

                  {/* Mini UI Preview Strip */}
                  <div className="rounded-2xl bg-slate-900 p-4 text-white">
                    <div className="flex items-center justify-between mb-2.5">
                      <span className="text-[11px] font-semibold text-slate-300">
                        {item.mockMetricTitle}
                      </span>
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Live ERP Output
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      {item.mockStats.map((st) => (
                        <div key={st.label} className="rounded-xl bg-slate-800/90 p-2.5">
                          <p className="text-[10px] text-slate-400 truncate">{st.label}</p>
                          <p className={`text-xs sm:text-sm font-bold mt-0.5 truncate ${st.tone ?? "text-white"}`}>
                            {st.value}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Feature Copy & Bullet Points */}
                <div className={`lg:col-span-6 space-y-5 ${reverse ? "lg:order-1" : ""}`}>
                  <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
                    {item.badge}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {item.subtitle}
                  </p>
                  <ul className="space-y-3 pt-1">
                    {item.points.map((pt) => (
                      <li key={pt} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <a
                      href="https://demo.campuscore.website"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-600 transition-colors"
                    >
                      Try Live in Demo <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <Link
                      href="/book-demo"
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      Request Walkthrough
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete 12-Module Grid */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Plus Everything Else Your Campus Runs On
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every module shares a single unified database—zero duplicate data entry across departments.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EXTRA_MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <div
                  key={mod.label}
                  className="rounded-2xl border border-slate-200 p-5 hover:border-red-300 hover:shadow-sm transition-all"
                >
                  <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{mod.label}</h3>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
