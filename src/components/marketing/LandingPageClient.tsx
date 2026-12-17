"use client";

import React, { useState } from "react";
import Link from "next/link";
import { buildSubdomainUrl, getAdminSubdomain } from "@/lib/host";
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
} from "lucide-react";

const ROLES_SHOWCASE = [
  {
    key: "Principal",
    title: "Principal / School Admin Command Center",
    desc: "Run Nursery–Class 12 operations from a single cockpit with real-time revenue vs. expense surplus, staff HR, and audit governance.",
    bullets: [
      "Approve admissions, batch-promote classes, and issue TC/Bonafide/ID PDFs",
      "Monitor daily teacher substitutions & clash-free timetables",
      "Full visibility into Audit Logs & Campus Helpdesk SLAs",
    ],
  },
  {
    key: "Teacher",
    title: "30-Second Classroom & AI Teaching Suite",
    desc: "Eliminate paperwork so teachers focus on students. Mark attendance in seconds and generate NEP-aligned question papers with AI.",
    bullets: [
      "1-tap Present/Absent/Late marking with instant parent absent alerts",
      "Enter theory/practical marks with auto CBSE/ICSE grade calculation",
      "AI Question Paper Generator & AI Holistic Student Remarks",
    ],
  },
  {
    key: "Parent",
    title: "Transparent Parent App & Online Fee Desk",
    desc: "Real-time visibility into ward attendance, homework, report cards, and 1-click UPI/Card fee payments.",
    bullets: [
      "Pay quarterly/monthly fees via UPI/Card and download PDF receipts",
      "Download official NEP 2020 Holistic Progress Cards anytime",
      "Request QR Early-Leave Gate Passes & submit leave applications",
    ],
  },
  {
    key: "Student",
    title: "Digital Student Portal & ID Card",
    desc: "A clean mobile-first hub for timetables, homework, attendance percentage, exam results, and verified digital ID cards.",
    bullets: [
      "Live weekly timetable & subject-wise homework tracker",
      "Digital Student ID card & attendance percentage gauge",
      "Download Term 1 & Annual NEP 2020 report cards",
    ],
  },
  {
    key: "Accountant",
    title: "Zero-Leakage Fee & Accounts Desk",
    desc: "Automate class-wise fee structures, sibling discounts, late-fee rules, and offline Cash/Cheque collection.",
    bullets: [
      "Daily Collection Reports & pending dues ledger",
      "Audit-logged manual waivers and discount rules",
      "Instant official PDF receipt generation",
    ],
  },
  {
    key: "Gatekeeper",
    title: "QR Gate Pass & Transport Security",
    desc: "Verify student early-leave passes in seconds and track active bus routes with driver contact logs.",
    bullets: [
      "Scan or enter GP-XXXXXX codes to authorize student exit",
      "Prevent duplicate or expired pass usage automatically",
      "Live bus route directory & stop timings",
    ],
  },
  {
    key: "Super Admin",
    title: "Multi-Tenant SaaS Control Plane",
    desc: "Onboard new schools with dedicated subdomains in 60 seconds and manage subscription tiers & module flags.",
    bullets: [
      "Provision <school>.campuscore.app with Nursery–12 preloaded",
      "Control Starter / Growth / Enterprise tiers & student caps",
      "Convert incoming Demo Leads into live tenants in 1 click",
    ],
  },
];

const BENTO_MODULES = [
  { icon: IndianRupee, title: "Smart Fee Engine", desc: "Custom fee heads, sibling discounts, UPI/Card checkout & PDF receipts." },
  { icon: CheckSquare, title: "30-Sec Attendance", desc: "1-tap section register with instant parent absent alerts." },
  { icon: GraduationCap, title: "NEP 2020 Report Cards", desc: "Auto CBSE/ICSE grading, rank & 360° co-scholastic PDF marksheets." },
  { icon: Calendar, title: "Timetable & Substitutions", desc: "Clash-free weekly grid + 1-click absent teacher replacement." },
  { icon: Briefcase, title: "Staff HR & Payroll", desc: "AES-256 encrypted salaries, staff attendance & PDF salary slips." },
  { icon: Bus, title: "Transport & Library", desc: "Bus route stoppages, ISBN book circulation & auto overdue fines." },
  { icon: QrCode, title: "QR Gate Pass Security", desc: "Parent-requested early-leave QR tokens verified at the school gate." },
  { icon: Sparkles, title: "AI Teaching Assistant", desc: "Generate Bloom's Taxonomy question papers & NEP student remarks." },
];

const PRICING_TIERS = [
  {
    name: "Starter",
    annualPerStudent: 180,
    monthlyPerStudent: 19,
    cap: "Up to 500 students",
    desc: "Essential ERP for growing primary & middle schools.",
    features: [
      "Admissions, Directory & Roll Numbers",
      "30-Sec Attendance & Notices",
      "Smart Fee Management & PDF Receipts",
      "CBSE/ICSE Report Cards",
    ],
    highlighted: false,
  },
  {
    name: "Growth",
    annualPerStudent: 280,
    monthlyPerStudent: 29,
    cap: "Up to 1,500 students",
    desc: "Complete K-12 suite with HR, Transport & Library.",
    features: [
      "Everything in Starter",
      "NEP 2020 Holistic Progress Cards",
      "Staff HR, Payroll & Substitution Desk",
      "Transport Routes, Library & QR Gate Pass",
    ],
    highlighted: true,
  },
  {
    name: "Enterprise",
    annualPerStudent: 380,
    monthlyPerStudent: 39,
    cap: "Unlimited students & campuses",
    desc: "AI-powered multi-campus OS with custom subdomain.",
    features: [
      "Everything in Growth",
      "AI Question Paper & Remarks Suite",
      "Custom <school>.campuscore.app Domain",
      "Immutable Audit Logs & Priority SLA",
    ],
    highlighted: false,
  },
];

const FAQS = [
  {
    q: "How is our school's student and financial data isolated?",
    a: "CampusCore enforces strict multi-tenant isolation at the database and middleware layers. Every tenant table is scoped by school_id, and sensitive PII such as Aadhaar, PAN, and salaries are encrypted with AES-256-GCM.",
  },
  {
    q: "Does it support CBSE, ICSE, and NEP 2020 report cards?",
    a: "Yes. CampusCore includes built-in CBSE/ICSE 8-point grading (A1–E), theory + practical split marks, and printable NEP 2020 360-degree Holistic Progress Cards.",
  },
  {
    q: "Can we migrate existing student data from Excel/CSV?",
    a: "Yes. Our Bulk CSV Student Import validates rows in real time and automatically generates admission numbers and sequential section roll numbers.",
  },
  {
    q: "Is there a mobile app for parents and teachers?",
    a: "CampusCore is a mobile-first Progressive Web App (PWA) with a native-like bottom navigation bar. Parents and teachers can install it directly on Android and iOS home screens.",
  },
];

export function LandingPageClient() {
  const [activeRole, setActiveRole] = useState(ROLES_SHOWCASE[0]);
  const [annualBilling, setAnnualBilling] = useState(true);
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
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-white">
              <School className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">CampusCore</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-red-600">Features</a>
            <a href="#roles" className="hover:text-red-600">Roles</a>
            <a href="#pricing" className="hover:text-red-600">Pricing</a>
            <a href="#security" className="hover:text-red-600">Security</a>
          </nav>

          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Find School Portal
            </Link>
            <Link
              href="/book-demo"
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 shadow-xs"
            >
              Book a Free Demo
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-red-950 text-white py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-12 lg:grid-cols-2 items-center">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> Built for Indian K-12 Schools (Nursery – Class 12)
            </span>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              The AI-First Operating System for Modern Schools.
            </h1>
            <p className="text-base sm:text-lg text-slate-300 max-w-xl">
              Unify admissions, 30-second attendance, UPI fee collection, NEP 2020 report cards, payroll, transport, and AI teaching tools in one multi-tenant platform.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-red-500 shadow-lg"
              >
                Book a Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/15"
              >
                Try Interactive Demo
              </Link>
            </div>
          </div>

          {/* Visual Dashboard Preview Card */}
          <div className="rounded-2xl border border-slate-700/80 bg-slate-900/90 p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <p className="text-xs text-slate-400">Live Campus Snapshot</p>
                <p className="text-sm font-bold text-white">Sunrise Public School · CBSE</p>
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
                <p className="text-[11px] text-slate-400 mt-1">UPI, Card &amp; Cash Desk</p>
              </div>
              <div className="rounded-xl bg-slate-800/80 p-4">
                <p className="text-xs text-slate-400">NEP 2020 Reports</p>
                <p className="text-2xl font-bold text-amber-300 mt-1">100%</p>
                <p className="text-[11px] text-slate-400 mt-1">1-Click PDF Marks Cards</p>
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

      {/* Interactive 7-Role Showcase */}
      <section id="roles" className="py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-slate-900">One Login. Seven Tailored Portals.</h2>
            <p className="mt-2 text-sm text-slate-600">
              Every stakeholder gets a purpose-built workspace enforced by role-based access control.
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

          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-8 shadow-sm grid gap-6 md:grid-cols-5 items-center">
            <div className="md:col-span-3 space-y-3">
              <span className="text-xs font-bold uppercase tracking-wider text-red-600">
                {activeRole.key} Portal
              </span>
              <h3 className="text-2xl font-bold text-slate-900">{activeRole.title}</h3>
              <p className="text-sm text-slate-600">{activeRole.desc}</p>
            </div>
            <div className="md:col-span-2 space-y-2.5">
              {activeRole.bullets.map((b, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{b}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Modules Bento Grid */}
      <section id="features" className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-slate-900">Everything Your School Needs</h2>
            <p className="mt-2 text-sm text-slate-600">
              Replace 6 disconnected tools with one cohesive K-12 operating system.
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

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <h2 className="text-3xl font-bold text-slate-900">Simple, Transparent Per-Student Pricing</h2>
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                  annualBilling ? "bg-red-600 text-white" : "text-slate-600"
                }`}
              >
                Annual Billing (Save 20%)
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

          <div className="grid gap-6 md:grid-cols-3">
            {PRICING_TIERS.map((tier) => (
              <div
                key={tier.name}
                className={`rounded-2xl border p-7 flex flex-col justify-between bg-white ${
                  tier.highlighted ? "border-red-600 ring-2 ring-red-600/15 shadow-lg" : "border-slate-200"
                }`}
              >
                <div className="space-y-4">
                  <div className="flex justify-between items-center">
                    <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
                    {tier.highlighted && (
                      <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-700">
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

                <Link
                  href="/book-demo"
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-sm font-semibold ${
                    tier.highlighted
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-slate-200 text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  Start with {tier.name}
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Security & Compliance Strip */}
      <section id="security" className="py-12 bg-slate-950 text-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center gap-3">
            <ShieldCheck className="h-7 w-7 text-emerald-400 shrink-0" />
            <div><p className="text-sm font-bold">Strict Tenant Isolation</p><p className="text-xs text-slate-400">Row-level school_id scoping</p></div>
          </div>
          <div className="flex items-center gap-3">
            <Lock className="h-7 w-7 text-red-400 shrink-0" />
            <div><p className="text-sm font-bold">AES-256-GCM Encryption</p><p className="text-xs text-slate-400">Aadhaar, PAN &amp; Salary protection</p></div>
          </div>
          <div className="flex items-center gap-3">
            <FileCheck className="h-7 w-7 text-amber-400 shrink-0" />
            <div><p className="text-sm font-bold">Immutable Audit Logs</p><p className="text-xs text-slate-400">Tracks every fee &amp; mark edit</p></div>
          </div>
          <div className="flex items-center gap-3">
            <CheckCircle2 className="h-7 w-7 text-purple-400 shrink-0" />
            <div><p className="text-sm font-bold">India DPDP Act Ready</p><p className="text-xs text-slate-400">RBAC + consent-first data design</p></div>
          </div>
        </div>
      </section>

      {/* FAQ Accordion */}
      <section className="py-20 bg-white">
        <div className="mx-auto max-w-3xl px-4 space-y-6">
          <h2 className="text-2xl font-bold text-center text-slate-900">Frequently Asked Questions</h2>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl">
            {FAQS.map((faq, idx) => (
              <div key={idx} className="p-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between text-left text-sm font-semibold text-slate-900 cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown className={`h-4 w-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
                </button>
                {openFaq === idx && <p className="mt-2.5 text-xs text-slate-600 leading-relaxed">{faq.a}</p>}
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
                <Sparkles className="h-3.5 w-3.5" /> Free Onboarding &amp; Data Migration
              </span>
              <h2 className="mt-3 text-2xl font-bold text-slate-900">Book a Personalized CampusCore Demo</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Launch your school or college subdomain (`yourschool.campuscore.website`) in under 24 hours.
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
      <footer className="border-t border-slate-200 bg-slate-50 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-slate-800">
            <School className="h-4 w-4 text-red-600" /> CampusCore K-12 SaaS
          </div>
          <div className="flex gap-5">
            <Link href="/book-demo" className="hover:text-red-600">Book Demo</Link>
            <Link href="/login" className="hover:text-red-600">Find School Portal</Link>
            <a
              href={buildSubdomainUrl(
                getAdminSubdomain(),
                "/login",
                typeof window !== "undefined" ? window.location.host : null
              )}
              className="text-slate-400 hover:text-red-600"
            >
              Platform Admin
            </a>
          </div>
          <p>© {new Date().getFullYear()} CampusCore Technologies. Made for Indian Schools.</p>
        </div>
      </footer>
    </div>
  );
}
