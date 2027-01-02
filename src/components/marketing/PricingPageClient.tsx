"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  ChevronDown,
  CreditCard,
  Database,
  FileSpreadsheet,
  GraduationCap,
  Headphones,
  HelpCircle,
  IndianRupee,
  Layers,
  MessageCircle,
  Minus,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { AnimatedStat, ScrollReveal } from "./MotionPrimitives";

const SCHOOL_PRICING_TIERS = [
  {
    id: "starter",
    name: "School Starter",
    badge: "Starting Phase Pick",
    annualPerStudent: 150,
    monthlyPerStudent: 16,
    minAnnualInr: 15000,
    cap: "Up to 500 students · Min ₹15,000/yr",
    desc: "Essential white-label ERP for primary, middle & growing private schools.",
    features: [
      "Free Excel Student & Staff Migration",
      "Custom Subdomain (yourschool.campuscore.website)",
      "School Logo & Campus Login Background",
      "30-Second Attendance & NEP Report Cards",
      "Offline Fee Desk, Concessions & Printed Bills",
      "Student & Parent Portal + Verifiable Certificates",
    ],
    highlighted: false,
  },
  {
    id: "growth",
    name: "School Growth",
    badge: "Most Popular",
    annualPerStudent: 240,
    monthlyPerStudent: 25,
    minAnnualInr: 24000,
    cap: "Up to 1,500 students · Min ₹24,000/yr",
    desc: "Complete K-12 ERP with Online Razorpay Fees, Transport, Library, Payroll & Hostel.",
    features: [
      "Everything in School Starter, plus:",
      "Razorpay / UPI Online Fees & Due Reminders",
      "Staff Payroll, Payslips, Expenses & Tally XML",
      "Bus Transport Routes, Driver Desk & Gatekeeper QR",
      "Library Catalog, Asset Inventory & Hostel",
      "Online CBT Quizzes & Auto Late-Fee Engine",
    ],
    highlighted: true,
  },
  {
    id: "enterprise",
    name: "School Enterprise",
    badge: "Trusts & Chains",
    annualPerStudent: 340,
    monthlyPerStudent: 35,
    minAnnualInr: 40000,
    cap: "1,500+ students · Min ₹40,000/yr",
    desc: "Multi-campus command center with AI Co-Pilot, Biometric API & custom domain.",
    features: [
      "Everything in School Growth, plus:",
      "Custom Domain Mapping (erp.yourschool.in)",
      "AI Academic Co-Pilot & Automated Paper Builder",
      "Biometric / RFID Webhook API Integration",
      "Multi-Campus Chairman / Director Overview",
      "Priority WhatsApp & Phone SLA Support",
    ],
    highlighted: false,
  },
];

const COLLEGE_PRICING_TIERS = [
  {
    id: "starter",
    name: "College Core",
    badge: "Degree & Jr. Colleges",
    annualPerStudent: 250,
    monthlyPerStudent: 26,
    minAnnualInr: 25000,
    cap: "Up to 500 students · Min ₹25,000/yr",
    desc: "Subject-wise attendance, 6M/12M semester fee billing & CGPA transcripts.",
    features: [
      "Subject-Wise Attendance & Timetable Slots",
      "6-Month Semester & 12-Month Fee Billing",
      "NEP SGPA / CGPA Transcripts & Electives",
      "Library Catalog, Admissions & Certificates",
      "Student, Parent & Faculty Role Portals",
      "Bulk Excel Migration & Branded Login",
    ],
    highlighted: false,
  },
  {
    id: "growth",
    name: "College Pro",
    badge: "Most Popular",
    annualPerStudent: 360,
    monthlyPerStudent: 38,
    minAnnualInr: 40000,
    cap: "Up to 2,000 students · Min ₹40,000/yr",
    desc: "Full campus ERP with Placements (TPO), Hostel, Labs, Payroll & CBT Exams.",
    features: [
      "Everything in College Core, plus:",
      "Placements & TPO Portal + Alumni Network",
      "Proctored Online CBT Exams & Quizzes",
      "Hostel & Gate Pass + Science/IT Lab Slots",
      "Staff Payroll, Expenses & Tally Prime XML",
      "Razorpay Online Fee Checkout & Reminders",
    ],
    highlighted: true,
  },
  {
    id: "enterprise",
    name: "University / Multi-Campus",
    badge: "Institutes & Groups",
    annualPerStudent: 480,
    monthlyPerStudent: 49,
    minAnnualInr: 75000,
    cap: "Unlimited seats · Min ₹75,000/yr",
    desc: "Multi-campus management with AI Co-Pilot, Biometric sync & Transport fleet.",
    features: [
      "Everything in College Pro, plus:",
      "AI Faculty Co-Pilot & Question Bank AI",
      "Biometric / RFID Webhook API & Transport Fleet",
      "Multi-Campus Director Command Overview",
      "Custom Domain Mapping & Dedicated SLA",
      "Priority Engineering Onboarding",
    ],
    highlighted: false,
  },
];

const COMPARISON_ROWS = [
  {
    feature: "White-Label Subdomain & Login Photo",
    starter: true,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Free Bulk Excel Import + Failed Rows Report",
    starter: true,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Student, Parent & Teacher Portals",
    starter: true,
    growth: true,
    enterprise: true,
  },
  {
    feature: "30-Sec Daily Attendance & Timetable",
    starter: true,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Fee Desk, Concessions & Daily Daybook",
    starter: "Basic Receipts",
    growth: true,
    enterprise: true,
  },
  {
    feature: "Razorpay / UPI Online Fee Collection",
    starter: false,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Staff Payroll, Payslips & Expense Ledger",
    starter: false,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Hostel Gate Pass & Gatekeeper QR Desk",
    starter: false,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Library Catalog & Bus Transport Routes",
    starter: false,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Verifiable Certificates (TC / Bonafide QR)",
    starter: true,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Online CBT Quizzes & AI Teacher Co-Pilot",
    starter: false,
    growth: true,
    enterprise: true,
  },
  {
    feature: "Custom Domain (erp.yourschool.in)",
    starter: false,
    growth: "Add-on",
    enterprise: true,
  },
  {
    feature: "Multi-Campus Director Overview",
    starter: false,
    growth: false,
    enterprise: true,
  },
];

const INCLUDED_GUARANTEES = [
  {
    icon: FileSpreadsheet,
    title: "Zero-Fee Excel Data Migration",
    desc: "Upload your existing student, staff, fee, library, and bus sheets in minutes—with instant row-by-row error reports.",
  },
  {
    icon: Layers,
    title: "White-Label School Identity",
    desc: "Your parents log in on yourschool.campuscore.website with your campus photo, emblem, and brand palette—never a generic template.",
  },
  {
    icon: Database,
    title: "Daily Automated Encrypted Backups",
    desc: "Every night's attendance, marks, and financial ledger is backed up automatically with 1-click full Excel data export anytime.",
  },
  {
    icon: Headphones,
    title: "Guided Clerk & Teacher Training",
    desc: "Live Hindi/English onboarding calls for your Principal, Accountant, and Teachers so your staff switches over smoothly in 24 hours.",
  },
];

const PRICING_FAQS: Array<{ q: string; a: React.ReactNode }> = [
  {
    q: "Are there any one-time setup, onboarding, or training charges?",
    a: "No. School subdomain setup, custom logo & login background configuration, bulk Excel migration, and live staff training are 100% included in every plan at ₹0 extra charge.",
  },
  {
    q: "Do you add any extra markup on Razorpay / UPI parent fee payments?",
    a: "CampusCore charges ₹0 platform markup on fee transactions. Fee collections settle directly into your school's verified Razorpay/bank account with standard payment gateway charges only.",
  },
  {
    q: "What if our student strength grows mid-academic session?",
    a: "Your school is never blocked during admissions season. If you cross your current tier cap, you only adjust the difference on your next billing cycle or upgrade smoothly anytime.",
  },
  {
    q: "Can we switch from Monthly to Annual or upgrade from Starter to Growth later?",
    a: "Yes. You can upgrade plans anytime from your School Admin Billing screen, and unused days from your current plan are adjusted pro-rata automatically.",
  },
  {
    q: "Do you provide official GST Tax Invoices for school trust audits?",
    a: "Yes. Every invoice is issued by CampusCore with full GST compliance so your school accountant and CA can claim input credit and file clean audits.",
  },
  {
    q: "How does the 14-day money-back guarantee work?",
    a: (
      <>
        If your staff is not satisfied within 14 days of going live, simply email{" "}
        <a
          href="mailto:support@campuscore.website"
          className="text-red-600 hover:underline font-semibold"
        >
          support@campuscore.website
        </a>{" "}
        and we issue a full refund—plus hand over your complete exported data in Excel.
      </>
    ),
  },
];

const PRESET_COUNTS = [250, 500, 1000, 1500, 2500];

export function PricingPageClient() {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [studentCountSlider, setStudentCountSlider] = useState(800);
  const [institutionMode, setInstitutionMode] = useState<"SCHOOL" | "COLLEGE">("SCHOOL");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const activeTiers = institutionMode === "COLLEGE" ? COLLEGE_PRICING_TIERS : SCHOOL_PRICING_TIERS;
  const recommendedTier =
    studentCountSlider <= 500
      ? activeTiers[0]
      : studentCountSlider <= (institutionMode === "COLLEGE" ? 2000 : 1500)
      ? activeTiers[1]
      : activeTiers[2];

  const perStudentRate = annualBilling
    ? recommendedTier.annualPerStudent
    : recommendedTier.monthlyPerStudent;

  const estimatedTotal = annualBilling
    ? Math.max(recommendedTier.minAnnualInr, studentCountSlider * perStudentRate)
    : Math.max(Math.round(recommendedTier.minAnnualInr / 12), studentCountSlider * perStudentRate);
  const monthlyEquivalent = annualBilling
    ? Math.round(recommendedTier.annualPerStudent / 12)
    : recommendedTier.monthlyPerStudent;
  const annualSavingsVsMonthly =
    studentCountSlider * (recommendedTier.monthlyPerStudent * 12 - recommendedTier.annualPerStudent);

  const whatsappText = encodeURIComponent(
    `Hi CampusCore team, we are interested in CampusCore (${recommendedTier.name} plan) for around ${studentCountSlider} students (${institutionMode === "COLLEGE" ? "College / Multi-Branch" : "K-12 School"}, ${annualBilling ? "Annual" : "Monthly"} billing). Please share a custom proposal.`
  );

  function renderCell(val: boolean | string) {
    if (val === true) {
      return (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Check className="h-3.5 w-3.5" />
        </span>
      );
    }
    if (val === false) {
      return (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-slate-100 text-slate-400">
          <Minus className="h-3.5 w-3.5" />
        </span>
      );
    }
    return (
      <span className="inline-block rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800">
        {val}
      </span>
    );
  }

  return (
    <MarketingShell>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white py-16 lg:py-22">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 -right-16 h-96 w-96 rounded-full bg-red-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -bottom-24 -left-16 h-80 w-80 rounded-full bg-emerald-500/10 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> Transparent INR Pricing · Zero Setup Fee
            </span>

            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              Predictable Per-Student Pricing Built for{" "}
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-red-400 via-rose-300 to-amber-200">
                Indian Schools &amp; Trusts
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Replace scattered fee registers, paper report cards, SMS packs, and separate transport apps with one white-label ERP portal starting at ₹150/student/year (₹12.50/month) for Schools and ₹250/student/year for Colleges.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="#calculator"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                <Calculator className="h-4 w-4" /> Calculate Your Plan
              </a>
              <Link
                href="/book-demo"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-white"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-2 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> 14-Day Money-Back Guarantee
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="h-4 w-4 text-amber-400" /> Free Excel Data Migration
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CreditCard className="h-4 w-4 text-sky-400" /> 0% Markup on UPI Fee Collections
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-3xl border border-white/15 bg-white/5 backdrop-blur-xl p-3 shadow-2xl">
              <div className="overflow-hidden rounded-2xl">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/marketing/pricing-principal.jpg"
                  alt="Indian school principal and trustee reviewing annual digital budget"
                  loading="lazy"
                  decoding="async"
                  className="h-72 sm:h-80 w-full object-cover transition-transform duration-700 hover:scale-105"
                />
              </div>

              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Setup &amp; Training</p>
                  <p className="text-lg font-extrabold text-emerald-400 mt-0.5">₹0 Free</p>
                  <p className="text-[11px] text-slate-300">Included in all plans</p>
                </div>
                <div className="rounded-2xl bg-slate-900/90 border border-white/10 px-4 py-3">
                  <p className="text-[11px] uppercase tracking-wider text-slate-400">Go-Live SLA</p>
                  <p className="text-lg font-extrabold text-white mt-0.5">24 Hours</p>
                  <p className="text-[11px] text-slate-300">With bulk Excel upload</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Animated Key Pricing Highlights */}
      <section className="border-b border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          <ScrollReveal delayMs={0}>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                <AnimatedStat target={150} prefix="₹" suffix="/yr" />
              </p>
              <p className="text-xs text-slate-600 mt-1">Starting School rate per student</p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={80}>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-700">
                <AnimatedStat target={0} prefix="₹" />
              </p>
              <p className="text-xs text-slate-600 mt-1">Setup, migration &amp; training cost</p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={160}>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-red-600">
                <AnimatedStat target={14} suffix=" Days" />
              </p>
              <p className="text-xs text-slate-600 mt-1">100% risk-free refund window</p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={240}>
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                <AnimatedStat target={100} suffix="%" />
              </p>
              <p className="text-xs text-slate-600 mt-1">School data ownership &amp; export</p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 3. Interactive Calculator & Plan Cards */}
      <section id="calculator" className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Controls Header */}
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 border border-red-200 px-3 py-1 text-xs font-semibold text-red-700">
              <IndianRupee className="h-3.5 w-3.5" /> Interactive Cost Estimator
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Estimate Your School&apos;s Exact Plan in Seconds
            </h2>
            <p className="text-sm text-slate-600">
              Slide to your current student strength and switch between Annual or Monthly billing.
            </p>
          </div>

          {/* Toggle Pills */}
          <div className="flex flex-wrap items-center justify-center gap-4">
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white/90 backdrop-blur-md p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${
                  annualBilling ? "glass-btn-primary text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Annual Billing
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    annualBilling ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  Save ~21%
                </span>
              </button>
              <button
                type="button"
                onClick={() => setAnnualBilling(false)}
                className={`rounded-full px-5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  !annualBilling ? "glass-btn-primary text-white" : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Monthly Billing
              </button>
            </div>

            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white/90 backdrop-blur-md p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setInstitutionMode("SCHOOL")}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  institutionMode === "SCHOOL"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Users className="h-3.5 w-3.5" /> K-12 School
              </button>
              <button
                type="button"
                onClick={() => setInstitutionMode("COLLEGE")}
                className={`rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                  institutionMode === "COLLEGE"
                    ? "bg-slate-900 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <GraduationCap className="h-3.5 w-3.5" /> College / Multi-Branch
              </button>
            </div>
          </div>

          {/* Calculator Card */}
          <ScrollReveal>
            <div className="mx-auto max-w-5xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-9 shadow-lg shadow-slate-200/60 space-y-7">
              <div className="grid gap-6 lg:grid-cols-12 items-center">
                <div className="lg:col-span-7 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                        Active Student Strength
                      </p>
                      <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">
                        {studentCountSlider.toLocaleString("en-IN")} Students
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {PRESET_COUNTS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setStudentCountSlider(preset)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition cursor-pointer ${
                            studentCountSlider === preset
                              ? "border-red-600 bg-red-50 text-red-700"
                              : "border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300"
                          }`}
                        >
                          {preset.toLocaleString("en-IN")}
                        </button>
                      ))}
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
                      className="w-full accent-red-600 cursor-pointer h-2"
                    />
                    <div className="flex justify-between text-[11px] font-medium text-slate-500">
                      <span>100</span>
                      <span>750</span>
                      <span>1,500</span>
                      <span>2,250</span>
                      <span>3,000+ Students</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 text-xs text-slate-600 pt-1">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 font-medium">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      Recommended: <strong className="text-slate-900">{recommendedTier.name}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-medium text-emerald-800">
                      Save ₹{annualSavingsVsMonthly.toLocaleString("en-IN")}/yr on Annual Plan
                    </span>
                  </div>
                </div>

                {/* Live Quote Summary Box */}
                <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-6 text-white space-y-4">
                  <div className="flex items-center justify-between text-xs text-slate-300">
                    <span>Estimated {annualBilling ? "Annual" : "Monthly"} Total</span>
                    <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-red-200">
                      {recommendedTier.name}
                    </span>
                  </div>
                  <div>
                    <p className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                      ₹{estimatedTotal.toLocaleString("en-IN")}
                      <span className="text-xs font-medium text-slate-300">
                        {" "}
                        / {annualBilling ? "year" : "month"}
                      </span>
                    </p>
                    <p className="text-xs text-slate-300 mt-1">
                      ₹{perStudentRate}/student/{annualBilling ? "year" : "month"} (~₹{monthlyEquivalent}/student/mo) · + GST as applicable
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <Link
                      href="/book-demo"
                      className="glass-btn-primary flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-semibold text-white"
                    >
                      Lock This Quote <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                    <a
                      href={`https://wa.me/917688899205?text=${whatsappText}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="glass-btn flex items-center justify-center gap-1.5 rounded-xl py-2.5 px-3 text-xs font-semibold text-emerald-200"
                    >
                      <MessageCircle className="h-3.5 w-3.5 text-emerald-400" /> WhatsApp Quote
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </ScrollReveal>

          {/* 3-Tier Cards */}
          <div className="grid gap-6 lg:grid-cols-3 pt-2">
            {activeTiers.map((tier, idx) => {
              const isMatched = tier.id === recommendedTier.id;
              return (
                <ScrollReveal key={tier.id} delayMs={idx * 90}>
                  <div
                    className={`premium-card h-full rounded-3xl bg-white p-7 flex flex-col justify-between ${
                      tier.highlighted
                        ? "border-2 border-red-600 shadow-xl ring-4 ring-red-50"
                        : isMatched
                        ? "border-2 border-slate-900 shadow-lg"
                        : "border border-slate-200 shadow-xs"
                    }`}
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            tier.highlighted
                              ? "bg-red-600 text-white"
                              : isMatched
                              ? "bg-slate-900 text-white"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {isMatched && !tier.highlighted ? "Matched to Slider" : tier.badge}
                        </span>
                      </div>

                      <p className="text-xs text-slate-500 leading-relaxed">{tier.desc}</p>

                      <div className="pt-1">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl sm:text-4xl font-extrabold text-slate-900">
                            ₹{annualBilling ? tier.annualPerStudent : tier.monthlyPerStudent}
                          </span>
                          <span className="text-xs text-slate-500">
                            / student / {annualBilling ? "year" : "month"}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-red-700 mt-1">{tier.cap}</p>
                      </div>

                      <ul className="space-y-2.5 pt-3 border-t border-slate-100">
                        {tier.features.map((f) => (
                          <li key={f} className="flex items-start gap-2 text-xs text-slate-700">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      href="/book-demo"
                      className={`mt-7 flex items-center justify-center gap-1.5 w-full rounded-xl py-3 text-center text-sm font-semibold ${
                        tier.highlighted
                          ? "glass-btn-primary text-white"
                          : "glass-btn-light text-slate-800"
                      }`}
                    >
                      Choose {tier.name} <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. Plan Comparison Matrix */}
      <section className="py-16 bg-white border-t border-slate-200/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Compare Every Module Across Plans
            </h2>
            <p className="text-sm text-slate-600">
              Clear capability breakdown so principals and management committees can decide fast.
            </p>
          </div>

          <ScrollReveal>
            <div className="overflow-x-auto rounded-3xl border border-slate-200 shadow-xs">
              <table className="w-full min-w-[640px] text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white text-xs uppercase tracking-wider">
                    <th className="py-4 px-5 font-semibold">CampusCore Capability</th>
                    <th className="py-4 px-4 text-center font-semibold">Starter</th>
                    <th className="py-4 px-4 text-center font-semibold bg-red-950/60">Growth</th>
                    <th className="py-4 px-4 text-center font-semibold">Enterprise</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs sm:text-sm bg-white">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-slate-800">{row.feature}</td>
                      <td className="py-3.5 px-4 text-center">{renderCell(row.starter)}</td>
                      <td className="py-3.5 px-4 text-center bg-red-50/30">{renderCell(row.growth)}</td>
                      <td className="py-3.5 px-4 text-center">{renderCell(row.enterprise)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 5. Zero Hidden Costs / Everything Included Free (with editorial image) */}
      <section className="py-16 bg-slate-50 border-t border-slate-200/80">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <ScrollReveal direction="left" className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/pricing-onboarding.jpg"
                alt="Indian school administrative staff completing smooth onboarding"
                loading="lazy"
                decoding="async"
                className="h-72 sm:h-80 w-full object-cover transition-transform duration-700 hover:scale-105"
              />
              <div className="p-6 space-y-1.5">
                <span className="inline-block rounded-full bg-emerald-50 border border-emerald-200 px-3 py-0.5 text-[11px] font-semibold text-emerald-700">
                  Zero Hidden Charges
                </span>
                <h3 className="text-lg font-bold text-slate-900">
                  White-Glove Migration &amp; Clerk Training Included
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                  We don&apos;t sell software and disappear. Our onboarding specialists help your clerks import Excel sheets and run live fee &amp; attendance drills.
                </p>
              </div>
            </div>
          </ScrollReveal>

          <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
            {INCLUDED_GUARANTEES.map((item, idx) => {
              const Icon = item.icon;
              return (
                <ScrollReveal key={item.title} delayMs={idx * 80}>
                  <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                    <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Multi-Branch & Trust Custom Quote Banner (with editorial image) */}
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <ScrollReveal direction="scale">
            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 text-white shadow-2xl border border-white/10 grid lg:grid-cols-12 items-center">
              <div className="lg:col-span-7 p-8 sm:p-11 space-y-4">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 px-3 py-1 text-xs font-semibold text-amber-200">
                  <Building2 className="h-3.5 w-3.5 text-amber-300" /> Educational Trusts &amp; Multi-Campus Groups
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold leading-tight">
                  Running 2+ Schools, Colleges, or Branches? Get Volume Trust Pricing.
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
                  Give your Chairman and Managing Director a single consolidated command dashboard across all campuses—complete with branch-wise fee collection, admission tracking, custom domains, and dedicated SLA support.
                </p>
                <div className="flex flex-wrap gap-3 pt-2">
                  <Link
                    href="/book-demo"
                    className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
                  >
                    Request Trust Proposal <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href={`https://wa.me/917688899205?text=${encodeURIComponent(
                      "Hi CampusCore team, we run multiple school/college branches and want volume Enterprise pricing for CampusCore."
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="glass-btn inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-emerald-200"
                  >
                    <MessageCircle className="h-4 w-4 text-emerald-400" /> Talk on WhatsApp
                  </a>
                </div>
              </div>

              <div className="lg:col-span-5 h-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/marketing/pricing-multibranch.jpg"
                  alt="Aerial view of modern multi-building Indian school and college campus"
                  loading="lazy"
                  decoding="async"
                  className="h-64 lg:h-full w-full object-cover"
                />
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 7. Pricing FAQs */}
      <section className="py-16 bg-slate-50 border-t border-slate-200/80">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
              <HelpCircle className="h-3.5 w-3.5 text-red-600" /> Billing &amp; Contract FAQs
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Common Questions from Principals &amp; Trustees
            </h2>
          </div>

          <div className="space-y-3">
            {PRICING_FAQS.map((faq, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={faq.q}
                  className="rounded-2xl border border-slate-200 bg-white overflow-hidden transition-shadow hover:shadow-xs"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full flex items-center justify-between gap-4 p-5 text-left cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="text-sm sm:text-base font-bold text-slate-900">{faq.q}</span>
                    <ChevronDown
                      className={`h-5 w-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-red-600" : ""
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-5 pt-0 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100">
                      <p className="pt-3">{faq.a}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
