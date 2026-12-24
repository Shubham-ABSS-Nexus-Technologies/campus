"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  School,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Sparkles,
  IndianRupee,
  CheckSquare,
  GraduationCap,
  Calendar,
  Briefcase,
  Bus,
  QrCode,
  Lock,
  FileCheck,
  ChevronDown,
  FileSpreadsheet,
  MessageCircle,
  Database,
  Globe,
} from "lucide-react";

const ROLES_SHOWCASE = [
  {
    key: "School Admin",
    title: "Principal & School Admin Command Center",
    desc: "Run Nursery–Class 12 or College operations from your own white-label subdomain (yourschool.campuscore.website) with zero-hassle Excel onboarding.",
    bullets: [
      "Import 2,000+ students & staff in 1 click from Excel with error reports",
      "Approve admissions, promote batches & issue QR-verified TC/Bonafide PDFs",
      "Monitor live fee collections, daily attendance & immutable Audit Logs",
    ],
    previewTitle: "Principal Command Snapshot",
    previewStats: [
      { label: "Active Students", value: "1,420", accent: "text-emerald-400" },
      { label: "Today Attendance", value: "96.4%", accent: "text-sky-400" },
      { label: "YTD Fee Surplus", value: "₹42.8L", accent: "text-amber-300" },
      { label: "Pending Leaves", value: "4", accent: "text-rose-300" },
    ],
  },
  {
    key: "Accountant (Fees & Daybook)",
    title: "Zero-Leakage Fee Desk & Accountant Daybook",
    desc: "Automate class-wise fee heads, scholarships, sibling concessions, Razorpay UPI checkout, and daily Cash/Cheque counter receipts.",
    bullets: [
      "Accept UPI, Cards, Cash & Cheque with instant PDF & email receipts",
      "Track daily Accountant Daybook with 1-click Excel/CSV export",
      "Enforce scholarship concessions & automatic late-fee rules",
    ],
    previewTitle: "Accountant Daybook & Collection",
    previewStats: [
      { label: "Today Counter + UPI", value: "₹2,45,000", accent: "text-emerald-400" },
      { label: "Pending Dues", value: "₹3.12L", accent: "text-rose-300" },
      { label: "Receipts Issued", value: "68", accent: "text-sky-400" },
      { label: "Scholarships Applied", value: "₹48,500", accent: "text-amber-300" },
    ],
  },
  {
    key: "Teachers",
    title: "30-Second Classroom & AI Teaching Suite",
    desc: "Eliminate manual registers so teachers focus on students. Mark attendance in seconds, grade assignments, and generate NEP question papers.",
    bullets: [
      "1-tap Present/Absent/Late marking with instant parent absent alerts",
      "Bulk exam marks entry with automatic CBSE/ICSE 8-point grading",
      "AI Question Paper Generator & NEP 2020 student remarks",
    ],
    previewTitle: "Faculty Daily Workspace",
    previewStats: [
      { label: "Class 10-A Marked", value: "42 / 44", accent: "text-emerald-400" },
      { label: "Homework Graded", value: "100%", accent: "text-sky-400" },
      { label: "Next Lecture", value: "11:15 AM", accent: "text-amber-300" },
      { label: "AI Papers Created", value: "12", accent: "text-purple-300" },
    ],
  },
  {
    key: "Parents & Students",
    title: "Transparent Parent & Digital Student Portal",
    desc: "Give parents real-time clarity on attendance, homework, bus routes, report cards, and 1-click UPI fee payments—all mobile-ready.",
    bullets: [
      "Pay fees via UPI/Card and download official PDF receipts anytime",
      "View Digital Student ID Card, timetable, syllabus & exam admit cards",
      "Download printable NEP 2020 Holistic Progress Cards & certificates",
    ],
    previewTitle: "Parent & Student App View",
    previewStats: [
      { label: "Ward Attendance", value: "97.2%", accent: "text-emerald-400" },
      { label: "Fee Status", value: "Paid", accent: "text-sky-400" },
      { label: "Bus Route", value: "Route #4", accent: "text-amber-300" },
      { label: "Term 1 Grade", value: "A1 (94%)", accent: "text-purple-300" },
    ],
  },
  {
    key: "Hostel & Gatekeeper",
    title: "QR Gate Pass, Hostel & Campus Security",
    desc: "Digitize hostel room allocations, warden outpass approvals, and instant QR verification at the school gate—preventing unauthorized exits.",
    bullets: [
      "Students/parents request Gate Passes; Wardens approve in 1 click",
      "Gatekeepers verify GP-XXXXXX QR tokens with Exit/Return timestamps",
      "Real-time hostel bed occupancy & transport route directories",
    ],
    previewTitle: "Gatekeeper & Hostel Desk",
    previewStats: [
      { label: "Active Gate Passes", value: "9", accent: "text-emerald-400" },
      { label: "Verified Exits Today", value: "14", accent: "text-sky-400" },
      { label: "Hostel Occupancy", value: "184 / 200", accent: "text-amber-300" },
      { label: "Security Alerts", value: "0", accent: "text-rose-300" },
    ],
  },
];

const BENTO_MODULES = [
  { icon: FileSpreadsheet, title: "Zero-Hassle Excel Import", desc: "Download sample .xlsx templates, upload 2,000 rows & get Failed Rows Reports." },
  { icon: Globe, title: "White-Label Subdomain", desc: "Custom logo, campus background photo & brand color on yourschool.campuscore.website." },
  { icon: IndianRupee, title: "Smart Fee & Daybook", desc: "Custom fee heads, concessions, Razorpay UPI checkout & Accountant Daybook." },
  { icon: CheckSquare, title: "30-Sec Attendance", desc: "1-tap section register with instant parent absent notifications." },
  { icon: GraduationCap, title: "NEP 2020 Report Cards", desc: "Auto CBSE/ICSE grading, rank & printable 360° PDF marksheets." },
  { icon: Briefcase, title: "Staff HR & Payroll", desc: "AES-256 encrypted salaries, staff attendance & printable salary slips." },
  { icon: Bus, title: "Transport & Library", desc: "Bus route stoppages, ISBN book circulation & automatic overdue fines." },
  { icon: QrCode, title: "QR Gate Pass & Certificates", desc: "Early-leave QR verification + verifiable TC, Bonafide & Character PDFs." },
];

const PRICING_TIERS = [
  {
    name: "Starter",
    annualPerStudent: 180,
    monthlyPerStudent: 19,
    cap: "Up to 500 students",
    desc: "Essential ERP for growing primary & middle schools.",
    features: [
      "Free Excel Data Migration",
      "White-Label Subdomain & Logo",
      "Daily Encrypted Backups",
      "Attendance, Fees & Report Cards",
    ],
    highlighted: false,
  },
  {
    name: "Growth",
    annualPerStudent: 280,
    monthlyPerStudent: 29,
    cap: "Up to 1,500 students",
    desc: "Complete K-12 & College suite with HR, Transport & Library.",
    features: [
      "Everything in Starter",
      "NEP 2020 Holistic Progress Cards",
      "Staff HR, Payroll & Daybook",
      "Hostel, Transport, Library & QR Pass",
    ],
    highlighted: true,
  },
  {
    name: "Enterprise",
    annualPerStudent: 380,
    monthlyPerStudent: 39,
    cap: "Unlimited students & campuses",
    desc: "AI-powered multi-campus OS with custom domain support.",
    features: [
      "Everything in Growth",
      "AI Question Paper & Remarks Suite",
      "Custom Domain (erp.yourschool.in)",
      "Immutable Audit Logs & Priority SLA",
    ],
    highlighted: false,
  },
];

const FAQS = [
  {
    q: "How quickly can our school go live with existing Excel student lists?",
    a: "Within 24 hours. Download our pre-formatted Excel template, paste your student, staff, or fee rows (up to 2,000 rows per upload), and import them in one click. Any invalid rows are exported into a Failed Rows Excel report for instant fixing.",
  },
  {
    q: "Do we get our own school branding and login URL?",
    a: "Yes. Every school gets a dedicated subdomain (yourschool.campuscore.website) featuring your school logo, campus background photo on the login screen, and primary brand color.",
  },
  {
    q: "How is our school's student and financial data secured?",
    a: "CampusCore enforces strict multi-tenant isolation by school_id, AES-256-GCM field encryption for sensitive PII, daily encrypted backups, and immutable audit logs operated by ABS Nexus Technologies.",
  },
  {
    q: "Does it support CBSE, ICSE, NEP 2020, and College grading?",
    a: "Yes. CampusCore supports CBSE/ICSE 8-point grading (A1–E), printable NEP 2020 Holistic Progress Cards, and higher-education SGPA/CGPA transcripts from one platform.",
  },
];

export function LandingPageClient() {
  const [activeRole, setActiveRole] = useState(ROLES_SHOWCASE[0]);
  const [annualBilling, setAnnualBilling] = useState(true);
  const [studentCountSlider, setStudentCountSlider] = useState(800);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [demoForm, setDemoForm] = useState({
    schoolName: "",
    contactName: "",
    email: "",
    phone: "",
    studentCount: "1000",
    city: "",
  });
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoSuccess, setDemoSuccess] = useState<string | null>(null);
  const [demoError, setDemoError] = useState<string | null>(null);

  const recommendedTier =
    studentCountSlider <= 500
      ? PRICING_TIERS[0]
      : studentCountSlider <= 1500
      ? PRICING_TIERS[1]
      : PRICING_TIERS[2];

  const estimatedCost = annualBilling
    ? studentCountSlider * recommendedTier.annualPerStudent
    : studentCountSlider * recommendedTier.monthlyPerStudent;

  // Conservative annual admin + paper + multi-tool savings estimate (₹450/student/yr)
  const estimatedAnnualSavings = studentCountSlider * 450;

  async function handleDemoLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDemoSubmitting(true);
    setDemoError(null);
    setDemoSuccess(null);
    try {
      const res = await fetch("/api/public/demo-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(demoForm),
      });
      const json = await res.json();
      if (!res.ok) {
        setDemoError(json.error || "Unable to submit request");
      } else {
        setDemoSuccess(json.message || "Demo request received! Our team will reach out shortly.");
        setDemoForm({ schoolName: "", contactName: "", email: "", phone: "", studentCount: "1000", city: "" });
      }
    } catch {
      setDemoError("Network error while submitting demo request.");
    } finally {
      setDemoSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900">
      {/* Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-white">
              <School className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">CampusCore</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-red-600">Features</a>
            <a href="#roles" className="hover:text-red-600">Roles</a>
            <a href="#pricing" className="hover:text-red-600">Pricing</a>
            <a href="#faq" className="hover:text-red-600">FAQ</a>
          </nav>

          <div className="flex items-center gap-2">
            <a
              href="https://demo.campuscore.website"
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              Live Sandbox
            </a>
            <a
              href="#request-demo"
              className="rounded-lg bg-red-600 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-red-700 shadow-xs whitespace-nowrap"
            >
              Book Free Demo
            </a>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-red-950 text-white py-16 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-2 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> Built for Indian School Principals &amp; Directors
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Your Own White-Label School ERP on{" "}
              <span className="text-red-400">yourschool.campuscore.website</span>
            </h1>
            <p className="text-sm sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              Go live in 24 hours with zero-hassle Excel onboarding. Unify admissions, 30-second attendance, UPI fee collection, Accountant Daybook, NEP 2020 report cards, transport, and hostel security.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#request-demo"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-red-500 shadow-lg"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="https://demo.campuscore.website"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/15"
              >
                Try Live Sandbox
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-2 text-xs text-slate-300">
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Free Excel Data Migration
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Custom School Logo &amp; Login BG
              </span>
              <span className="flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> 14-Day Refund Guarantee
              </span>
            </div>
          </div>

          {/* Visual Dashboard Preview Card */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-5 sm:p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <p className="text-xs text-slate-400">White-Label Campus Portal</p>
                <p className="text-sm font-bold text-white">sunrise.campuscore.website · CBSE</p>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                99.9% Uptime
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-800/80 p-4">
                <p className="text-xs text-slate-400">Daily Attendance</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">96.4%</p>
                <p className="text-[11px] text-slate-400 mt-1">Instant parent alerts active</p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-4">
                <p className="text-xs text-slate-400">Fee Collection</p>
                <p className="text-2xl font-bold text-red-400 mt-1">₹18.4L</p>
                <p className="text-[11px] text-slate-400 mt-1">UPI, Card &amp; Daybook Desk</p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-4">
                <p className="text-xs text-slate-400">Excel Onboarding</p>
                <p className="text-2xl font-bold text-amber-300 mt-1">2,000 rows</p>
                <p className="text-[11px] text-slate-400 mt-1">1-Click bulk import &amp; report</p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-4">
                <p className="text-xs text-slate-400">AI Question Papers</p>
                <p className="text-2xl font-bold text-purple-300 mt-1">15 sec</p>
                <p className="text-[11px] text-slate-400 mt-1">Bloom&apos;s Taxonomy aligned</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Role-Based Feature Tabs */}
      <section id="roles" className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              One Platform. Purpose-Built Portals for Every Role.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Click any role below to preview their daily workflow and command metrics.
            </p>
          </div>

          <div className="flex flex-wrap justify-center gap-2">
            {ROLES_SHOWCASE.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setActiveRole(r)}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  activeRole.key === r.key
                    ? "bg-red-600 text-white shadow-xs"
                    : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {r.key}
              </button>
            ))}
          </div>

          <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
              <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600">
                {activeRole.key}
              </span>
              <h3 className="text-xl sm:text-2xl font-bold text-slate-900">{activeRole.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{activeRole.desc}</p>
              <div className="space-y-2.5 pt-1">
                {activeRole.bullets.map((b, idx) => (
                  <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{b}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Visual UI Mockup Preview */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 p-5 text-white shadow-lg space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <p className="text-xs font-semibold text-slate-300">{activeRole.previewTitle}</p>
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {activeRole.previewStats.map((st) => (
                  <div key={st.label} className="rounded-xl bg-slate-800/90 p-3.5">
                    <p className="text-[11px] text-slate-400">{st.label}</p>
                    <p className={`mt-1 text-lg font-bold ${st.accent}`}>{st.value}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Modules Bento Grid */}
      <section id="features" className="py-16 sm:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Everything Your School Needs</h2>
            <p className="mt-2 text-sm text-slate-600">
              Replace 6 disconnected tools with one cohesive K-12 &amp; College operating system.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {BENTO_MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.title}
                  className="rounded-2xl border border-slate-200 p-6 hover:border-red-300 hover:shadow-md transition-all"
                >
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-bold text-slate-900">{m.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{m.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive School Pricing & Savings Calculator (INR) */}
      <section id="pricing" className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Transparent INR Pricing &amp; School Savings Calculator
            </h2>
            <p className="text-sm text-slate-600">
              All plans include free Excel migration, custom school branding, and daily encrypted backups.
            </p>
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                  annualBilling ? "bg-red-600 text-white" : "text-slate-600"
                }`}
              >
                Annual Billing (Save 22%)
              </button>
              <button
                type="button"
                onClick={() => setAnnualBilling(false)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                  !annualBilling ? "bg-red-600 text-white" : "text-slate-600"
                }`}
              >
                Monthly Billing
              </button>
            </div>
          </div>

          {/* Interactive Student-Count Slider */}
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                  Estimate Your School Investment
                </p>
                <p className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                  {studentCountSlider.toLocaleString("en-IN")} Students · Recommended:{" "}
                  <span className="text-red-600">{recommendedTier.name}</span>
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  ₹{estimatedCost.toLocaleString("en-IN")}
                  <span className="text-xs font-medium text-slate-500">
                    /{annualBilling ? "year" : "month"}
                  </span>
                </p>
                <p className="text-xs font-semibold text-emerald-700">
                  Est. ₹{estimatedAnnualSavings.toLocaleString("en-IN")}/yr saved on paper &amp; legacy tools
                </p>
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="range"
                min={100}
                max={3000}
                step={50}
                value={studentCountSlider}
                onChange={(e) => setStudentCountSlider(Number(e.target.value))}
                aria-label="Student count slider"
                className="w-full accent-red-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-medium text-slate-500">
                <span>100 Students</span>
                <span>1,000 Students</span>
                <span>2,000 Students</span>
                <span>3,000 Students</span>
              </div>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl bg-white p-7 flex flex-col justify-between ${
                  tier.highlighted
                    ? "border-2 border-red-600 shadow-xl ring-4 ring-red-50"
                    : "border border-slate-200 shadow-xs"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
                    {tier.highlighted && (
                      <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                        Most Popular
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{tier.desc}</p>
                  <div>
                    <span className="text-3xl font-extrabold text-slate-900">
                      ₹{annualBilling ? tier.annualPerStudent : tier.monthlyPerStudent}
                    </span>
                    <span className="text-xs text-slate-500">
                      {" "}
                      / student / {annualBilling ? "year" : "month"}
                    </span>
                    <p className="text-xs font-medium text-red-700 mt-1">{tier.cap}</p>
                  </div>
                  <ul className="space-y-2 pt-2 border-t border-slate-100">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-center gap-2 text-xs text-slate-700">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <a
                  href="#request-demo"
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-sm font-semibold ${
                    tier.highlighted
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-slate-200 text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  Start with {tier.name}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Data Security & Compliance Strip */}
      <section id="security" className="py-12 bg-slate-950 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3">
            <Database className="h-7 w-7 text-emerald-400 shrink-0" />
            <div>
              <p className="text-sm font-bold">Daily Encrypted Backups</p>
              <p className="text-xs text-slate-400">Automated snapshots &amp; CSV export</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Lock className="h-7 w-7 text-red-400 shrink-0" />
            <div>
              <p className="text-sm font-bold">AES-256-GCM Encryption</p>
              <p className="text-xs text-slate-400">Strict school_id tenant isolation</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <FileCheck className="h-7 w-7 text-amber-400 shrink-0" />
            <div>
              <p className="text-sm font-bold">Granular Role Permissions</p>
              <p className="text-xs text-slate-400">RBAC + immutable audit logs</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-purple-400 shrink-0" />
            <div>
              <p className="text-sm font-bold">ABS Nexus Technologies</p>
              <p className="text-xs text-slate-400">India DPDP Act compliant platform</p>
            </div>
          </div>
        </div>
      </section>

      {/* Principal FAQ Accordion */}
      <section id="faq" className="py-16 sm:py-20 bg-white">
        <div className="mx-auto max-w-3xl px-4 space-y-6">
          <h2 className="text-2xl font-bold text-center text-slate-900">
            Frequently Asked Questions by Principals
          </h2>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl">
            {FAQS.map((faq, idx) => (
              <div key={idx} className="p-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-900 cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      openFaq === idx ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{faq.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Book Live Demo Lead Capture */}
      <section id="request-demo" className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <div className="text-center max-w-2xl mx-auto mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700">
                <Sparkles className="h-3.5 w-3.5" /> Free Onboarding &amp; Excel Data Migration
              </span>
              <h2 className="mt-3 text-2xl font-bold text-slate-900">
                Book a Personalized CampusCore Demo
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Launch your school or college subdomain (yourschool.campuscore.website) in under 24 hours.
              </p>
            </div>
            {demoSuccess ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-sm font-medium text-emerald-800">
                {demoSuccess}
              </div>
            ) : (
              <form onSubmit={handleDemoLeadSubmit} className="grid gap-4 sm:grid-cols-2">
                <input
                  required
                  value={demoForm.schoolName}
                  onChange={(e) => setDemoForm({ ...demoForm, schoolName: e.target.value })}
                  placeholder="Institution / School Name *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
                <input
                  required
                  value={demoForm.contactName}
                  onChange={(e) => setDemoForm({ ...demoForm, contactName: e.target.value })}
                  placeholder="Your Name & Designation *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={demoForm.email}
                  onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                  placeholder="Official Email *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
                <input
                  required
                  value={demoForm.phone}
                  onChange={(e) => setDemoForm({ ...demoForm, phone: e.target.value })}
                  placeholder="Phone / WhatsApp Number *"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
                <input
                  value={demoForm.city}
                  onChange={(e) => setDemoForm({ ...demoForm, city: e.target.value })}
                  placeholder="City / State"
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
                <select
                  value={demoForm.studentCount}
                  onChange={(e) => setDemoForm({ ...demoForm, studentCount: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                >
                  <option value="200">Under 250 Students</option>
                  <option value="400">250 - 500 Students</option>
                  <option value="1000">500 - 1,500 Students</option>
                  <option value="2000">1,500+ Students</option>
                </select>
                {demoError && (
                  <p className="sm:col-span-2 text-xs font-medium text-red-600">{demoError}</p>
                )}
                <div className="sm:col-span-2 flex justify-center pt-1">
                  <button
                    type="submit"
                    disabled={demoSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                  >
                    {demoSubmitting ? "Submitting..." : "Schedule Free Demo"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <School className="h-4 w-4 text-red-600" /> CampusCore by ABS Nexus Technologies
          </div>
          <div className="flex flex-wrap gap-5">
            <Link href="/book-demo" className="hover:text-red-600">Book Demo</Link>
            <Link href="/login" className="hover:text-red-600">Find School Portal</Link>
            <Link href="/privacy" className="hover:text-red-600">Privacy</Link>
            <Link href="/terms" className="hover:text-red-600">Terms</Link>
            <Link href="/refund-policy" className="hover:text-red-600">Refund Policy</Link>
          </div>
          <p>© {new Date().getFullYear()} ABS Nexus Technologies. Made for Indian Schools.</p>
        </div>
      </footer>

      {/* Floating WhatsApp Inquiry Button */}
      <a
        href="https://wa.me/919999999999?text=Hi%20CampusCore%20team%2C%20I%20would%20like%20a%20free%20demo%20for%20our%20school."
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp Inquiry"
        className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-4 py-3 text-xs sm:text-sm font-semibold text-white shadow-xl hover:bg-emerald-700 transition-transform hover:scale-105"
      >
        <MessageCircle className="h-4 w-4" />
        <span className="hidden sm:inline">WhatsApp Demo</span>
      </a>
    </div>
  );
}
