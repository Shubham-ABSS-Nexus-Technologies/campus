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
  ChevronDown,
  FileSpreadsheet,
  MessageCircle,
  Database,
  Globe,
  Menu,
  X,
  GraduationCap,
  Headphones,
  ExternalLink,
  Mail,
} from "lucide-react";

const HERO_PREVIEW_ROLES = ["Admin", "Accountant", "Teacher", "Parent", "Gatekeeper"];

const ROLES_SHOWCASE = [
  {
    key: "School Admin",
    title: "Principal & School Admin Command Center",
    desc: "Control admissions, classes, staff, fees, and compliance from your own branded subdomain (yourschool.campuscore.website).",
    bullets: [
      "Onboard 2,000+ students & staff in 1 click from Excel with error reports",
      "1-Click Academic Year Rollover & Alumni Directory graduation",
      "Issue QR-verified TC, Bonafide & Character certificates in seconds",
      "Monitor live fee collections, daily attendance & immutable Audit Logs",
    ],
    previewTitle: "Principal Command Snapshot",
    previewRows: [
      { label: "Active Students", value: "1,420", status: "Nursery – Class 12" },
      { label: "Today Attendance", value: "96.4%", status: "SMS/Alerts Sent" },
      { label: "YTD Fee Collected", value: "₹42.8L", status: "Zero Leakage" },
      { label: "Certificates Issued", value: "18", status: "QR Verified" },
    ],
  },
  {
    key: "Accountant",
    title: "Zero-Leakage Fee Desk, Concessions & Daybook",
    desc: "Eliminate manual fee registers with automated class-wise fee structures, scholarship concessions, Razorpay UPI, and daily Daybook reports.",
    bullets: [
      "Fee Concessions & sibling scholarships tracked with audit approval",
      "Accept UPI, Cards, Cash & Cheque with instant PDF & email receipts",
      "Daily Counter Collection Daybook with 1-click Excel/CSV export",
      "Real-time pending dues & automated parent fee reminders",
    ],
    previewTitle: "Accountant Fee & Daybook Desk",
    previewRows: [
      { label: "Today Counter + UPI", value: "₹2,45,000", status: "68 Receipts" },
      { label: "Pending Dues", value: "₹3,12,400", status: "Reminders Ready" },
      { label: "Concessions Approved", value: "₹48,500", status: "14 Scholarships" },
      { label: "Cash / Cheque Tally", value: "100%", status: "Daybook Balanced" },
    ],
  },
  {
    key: "Teacher",
    title: "30-Second Classroom, Attendance & Marks Suite",
    desc: "Save teachers 6+ hours every week by replacing paper registers with fast mobile-ready attendance, homework, and marks entry.",
    bullets: [
      "1-tap Present/Absent/Late attendance with instant parent alerts",
      "Bulk exam marks entry with auto CBSE/ICSE 8-point grading",
      "Upload study materials, worksheets & grade homework online",
      "Manage weekly class timetables & student leave approvals",
    ],
    previewTitle: "Teacher Daily Workspace",
    previewRows: [
      { label: "Class 10-A Attendance", value: "42 / 44", status: "Marked in 22s" },
      { label: "Mid-Term Marks", value: "Submitted", status: "Auto-Graded" },
      { label: "Homework Pending", value: "6", status: "Online Review" },
      { label: "Next Period", value: "11:15 AM", status: "Class 9-B Maths" },
    ],
  },
  {
    key: "Student",
    title: "Digital Student Portal, ID Card & Report Cards",
    desc: "Give students a clean, modern portal for daily timetables, attendance tracking, downloadable report cards, and verified digital ID cards.",
    bullets: [
      "Verified Digital Student ID Card with QR authenticity check",
      "View monthly attendance %, daily timetable & homework deadlines",
      "Download printable NEP 2020 Report Cards & exam admit cards",
      "Track issued library books, bus route & request Bonafide certificates",
    ],
    previewTitle: "Student Digital Campus",
    previewRows: [
      { label: "Attendance Rate", value: "97.2%", status: "184 / 189 Days" },
      { label: "Term 1 Result", value: "94.0%", status: "Grade A1" },
      { label: "Library Books", value: "2 Issued", status: "Due in 5 days" },
      { label: "Digital ID", value: "Active", status: "QR Verified" },
    ],
  },
  {
    key: "Parent",
    title: "Transparent Parent Portal & 1-Click Fee Pay",
    desc: "Keep parents informed and build trust with instant absence alerts, homework visibility, transport details, and online UPI fee payments.",
    bullets: [
      "Pay school fees online via UPI/Card & download receipts anytime",
      "Instant visibility into daily attendance & teacher remarks",
      "Request early-leave Gate Passes & submit student leave notes",
      "Switch between multiple children under a single parent login",
    ],
    previewTitle: "Parent Family Dashboard",
    previewRows: [
      { label: "Ward Attendance", value: "Present", status: "Checked in 8:05 AM" },
      { label: "Next Fee Due", value: "₹0", status: "Q2 Paid via UPI" },
      { label: "Bus Route #4", value: "On Time", status: "Driver Verified" },
      { label: "Upcoming PTM", value: "Saturday", status: "10:30 AM Slot" },
    ],
  },
  {
    key: "Warden",
    title: "Hostel Room Allocation & Outpass Approvals",
    desc: "Manage residential blocks, room capacities, bed allocations, and student hostel gate pass requests cleanly from one desk.",
    bullets: [
      "Bulk import hostel blocks & rooms via Excel in seconds",
      "Track real-time bed occupancy & vacant slots per block",
      "Approve or reject student/parent hostel outpass requests",
      "Maintain digital hostel register synced with Gatekeeper logs",
    ],
    previewTitle: "Hostel Warden Control",
    previewRows: [
      { label: "Total Capacity", value: "200 Beds", status: "Boys & Girls" },
      { label: "Occupied Beds", value: "184", status: "92% Full" },
      { label: "Pending Outpasses", value: "5", status: "Awaiting Approval" },
      { label: "Students Out", value: "3", status: "Return Due 6 PM" },
    ],
  },
  {
    key: "Gatekeeper",
    title: "Live Gate Pass Verification & Visitor Log",
    desc: "Strengthen campus safety with instant QR Gate Pass verification, student pickup checks, and digital visitor entry/exit logs.",
    bullets: [
      "Verify GP-XXXXXX Gate Pass QR codes before student exit",
      "Record exact Exit & Return timestamps synced to parents & warden",
      "Log walk-in visitors, parents & delivery entries with ID check",
      "Prevent duplicate or expired pass usage automatically",
    ],
    previewTitle: "Campus Security Gate Desk",
    previewRows: [
      { label: "Active Passes Today", value: "9", status: "Approved by Warden" },
      { label: "Verified Exits", value: "7", status: "Parents Notified" },
      { label: "Visitors Inside", value: "4", status: "Badge Issued" },
      { label: "Expired / Blocked", value: "1", status: "Auto-Rejected" },
    ],
  },
];

const WHY_SWITCH_FEATURES = [
  {
    icon: Globe,
    title: "White-Label Subdomain & Login Branding",
    desc: "Your school logo, campus background photo, and brand colors on yourschool.campuscore.website.",
  },
  {
    icon: FileSpreadsheet,
    title: "Bulk Excel Import + Failed Rows Report",
    desc: "Upload thousands of students, staff, classes, and fees cleanly—and download a ready-to-fix Excel report for any invalid rows.",
  },
  {
    icon: GraduationCap,
    title: "1-Click Academic Rollover & Alumni Directory",
    desc: "Promote entire classes to the next academic session effortlessly while graduating final-year batches into your Alumni Network.",
  },
  {
    icon: IndianRupee,
    title: "Fee Concessions, Receipts & Daily Daybook",
    desc: "Zero-leakage fee management with scholarships, Razorpay UPI, offline Cash/Cheque counter receipts, and daily Daybook exports.",
  },
  {
    icon: Database,
    title: "Automated Daily Backups & Role Permissions",
    desc: "Bank-grade AES-256 encryption, strict tenant isolation, granular RBAC permissions, and immutable audit logs.",
  },
  {
    icon: Headphones,
    title: "Dedicated Onboarding & Support",
    desc: "Fast, guided setup for school clerks, accountants, and teachers so your campus goes live without disruption.",
  },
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
      "Custom School Subdomain & Logo",
      "30-Sec Attendance & Report Cards",
      "Smart Fee Desk & Staff Training",
    ],
    highlighted: false,
  },
  {
    name: "Growth",
    annualPerStudent: 280,
    monthlyPerStudent: 29,
    cap: "Up to 1,500 students",
    desc: "Complete K-12 suite with HR, Transport, Hostel & Library.",
    features: [
      "Everything in Starter",
      "Free Excel Migration + Daybook",
      "NEP 2020 Holistic Progress Cards",
      "Staff Payroll, Transport & QR Gate Pass",
    ],
    highlighted: true,
  },
  {
    name: "Enterprise / Multi-Branch",
    annualPerStudent: 380,
    monthlyPerStudent: 39,
    cap: "Unlimited students & campuses",
    desc: "Multi-campus command center with custom domain & priority SLA.",
    features: [
      "Everything in Growth",
      "Custom Domain (erp.yourschool.in)",
      "Multi-Campus Director Overview",
      "Dedicated Onboarding & Priority Support",
    ],
    highlighted: false,
  },
];

const FAQS = [
  {
    q: "How does Excel migration work for our existing student & fee records?",
    a: "Download our formatted .xlsx template, paste your student, staff, class, or fee records (up to 2,000 rows per upload), and upload. Valid rows save instantly while any errors are exported in a Failed Rows Excel report so your clerk can fix and re-upload in minutes.",
  },
  {
    q: "Do you provide training for our teachers, clerks, and accountant?",
    a: "Yes. Every plan includes dedicated live onboarding and staff training sessions for your office clerks, fee accountant, and teachers so everyone feels confident from Day 1.",
  },
  {
    q: "Can we use our own school logo and background photo on the login page?",
    a: "Yes. Your portal (yourschool.campuscore.website) displays your official school logo, custom campus background photo, and primary brand color—so parents and students see your school identity, not third-party branding.",
  },
  {
    q: "How safe is our school's student and financial data?",
    a: "Every school operates in a strictly isolated tenant workspace with automated daily backups, AES-256-GCM encryption for sensitive PII, and immutable audit logs tracking every fee edit and marks update.",
  },
  {
    q: "Can parents, teachers, and principals access CampusCore on mobile?",
    a: "Yes. CampusCore is mobile-first and works smoothly on any Android or iOS browser, as well as the CampusCore Android app—allowing teachers to mark attendance and parents to pay fees from their phone.",
  },
  {
    q: "How fast can our school go live?",
    a: "Most schools go live within 24 hours. Once you share your school details, we provision your subdomain, help import your Excel roster, and activate all 7 role portals immediately.",
  },
];

export function LandingPageClient() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeRole, setActiveRole] = useState(ROLES_SHOWCASE[0]);
  const [annualBilling, setAnnualBilling] = useState(true);
  const [studentCountSlider, setStudentCountSlider] = useState(800);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [demoForm, setDemoForm] = useState({
    contactName: "",
    schoolName: "",
    city: "",
    studentCount: "500",
    phone: "",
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

  const estimatedTotal = annualBilling
    ? studentCountSlider * recommendedTier.annualPerStudent
    : studentCountSlider * recommendedTier.monthlyPerStudent;

  const perStudentRate = annualBilling
    ? recommendedTier.annualPerStudent
    : recommendedTier.monthlyPerStudent;

  async function handleDemoLeadSubmit(e: React.FormEvent) {
    e.preventDefault();
    setDemoError(null);
    setDemoSuccess(null);

    const normalizedPhone = demoForm.phone
      .replace(/[\s\-+]/g, "")
      .replace(/^91(?=\d{10}$)/, "");
    if (!/^\d{10}$/.test(normalizedPhone)) {
      setDemoError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setDemoSubmitting(true);
    try {
      const res = await fetch("/api/public/demo-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contactName: demoForm.contactName.trim(),
          schoolName: demoForm.schoolName.trim(),
          city: demoForm.city.trim() || "India",
          studentCount: Number(demoForm.studentCount) || 500,
          phone: normalizedPhone,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDemoError(json.error || "Unable to submit request. Please try again.");
      } else {
        setDemoSuccess(
          "Thank you! Your demo request is confirmed. Our onboarding specialist will call you shortly."
        );
        setDemoForm({
          contactName: "",
          schoolName: "",
          city: "",
          studentCount: "500",
          phone: "",
        });
      }
    } catch {
      setDemoError("Network error while submitting demo request.");
    } finally {
      setDemoSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-white text-slate-900 scroll-smooth">
      {/* 1. Sticky Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-600 text-white shadow-xs">
              <School className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight text-slate-900">CampusCore</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#features" className="hover:text-red-600 transition-colors">Features</a>
            <a href="#roles" className="hover:text-red-600 transition-colors">Role Portals</a>
            <a href="#pricing" className="hover:text-red-600 transition-colors">Pricing</a>
            <a href="#faq" className="hover:text-red-600 transition-colors">FAQ</a>
          </nav>

          <div className="hidden md:flex items-center gap-2.5">
            <a
              href="https://demo.campuscore.website"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Live Demo <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="#book-demo"
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 shadow-xs"
            >
              Book Free Demo
            </a>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="md:hidden rounded-lg border border-slate-200 p-2 text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Mobile Hamburger Menu */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-3 shadow-lg">
            <div className="flex flex-col space-y-2.5 text-sm font-medium text-slate-700">
              <a href="#features" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-red-600">
                Features
              </a>
              <a href="#roles" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-red-600">
                Role Portals
              </a>
              <a href="#pricing" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-red-600">
                Pricing
              </a>
              <a href="#faq" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-red-600">
                FAQ
              </a>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center gap-1 rounded-lg border border-slate-200 py-2.5 text-xs font-semibold text-slate-700"
              >
                Live Demo <ExternalLink className="h-3 w-3" />
              </a>
              <a
                href="#book-demo"
                onClick={() => setMobileMenuOpen(false)}
                className="flex items-center justify-center rounded-lg bg-red-600 py-2.5 text-xs font-semibold text-white"
              >
                Book Free Demo
              </a>
            </div>
          </div>
        )}
      </header>

      {/* 2. Hero Section (Above the Fold) */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-red-950 text-white py-14 sm:py-20 lg:py-24">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3.5 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> Built for Indian CBSE, ICSE &amp; State Board Schools
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Your School&apos;s Own Branded ERP Portal — Fees, Attendance, Exams &amp; Parent Updates in One Place
            </h1>
            <p className="text-sm sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
              Launch your custom white-label portal (<span className="font-mono text-red-300">yourschool.campuscore.website</span>) in 24 hours with 1-click Excel data migration and dedicated staff onboarding.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3.5 text-sm font-semibold text-white hover:bg-red-500 shadow-lg"
              >
                Explore Live Demo <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href="#book-demo"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-500 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/15"
              >
                Schedule Free Demo
              </a>
              <a
                href="https://wa.me/919999999999?text=Hi%20CampusCore%20team%2C%20I%20would%20like%20to%20schedule%20a%20free%20school%20ERP%20demo."
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-600/20 px-4 py-3.5 text-sm font-semibold text-emerald-200 hover:bg-emerald-600/30"
              >
                <MessageCircle className="h-4 w-4 text-emerald-400" /> WhatsApp Inquiry
              </a>
            </div>
          </div>

          {/* Right-side live mock of sunrise.campuscore.website */}
          <div className="lg:col-span-5 rounded-2xl border border-slate-700/80 bg-slate-900/95 p-5 sm:p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <p className="text-[11px] font-mono text-red-300">sunrise.campuscore.website</p>
                <p className="text-sm font-bold text-white">Sunrise Public School · CBSE</p>
              </div>
              <span className="rounded-full bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
                Live Preview
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-800/85 p-4">
                <p className="text-xs text-slate-400">Today&apos;s Fee Collection</p>
                <p className="text-2xl font-bold text-emerald-400 mt-1">₹2,48,500</p>
                <p className="text-[11px] text-slate-400 mt-1">UPI, Cash &amp; Daybook</p>
              </div>
              <div className="rounded-xl bg-slate-800/85 p-4">
                <p className="text-xs text-slate-400">Attendance %</p>
                <p className="text-2xl font-bold text-sky-400 mt-1">96.4%</p>
                <p className="text-[11px] text-slate-400 mt-1">1,368 / 1,420 Present</p>
              </div>
              <div className="col-span-2 rounded-xl bg-slate-800/85 p-4 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-400">Pending Dues</p>
                  <p className="text-xl font-bold text-amber-300 mt-0.5">₹3,12,000</p>
                </div>
                <span className="rounded-lg bg-red-600/20 border border-red-500/30 px-2.5 py-1 text-[11px] font-semibold text-red-200">
                  42 Reminders Queued
                </span>
              </div>
            </div>

            <div className="pt-1">
              <p className="text-[11px] text-slate-400 mb-2">Role Switcher</p>
              <div className="flex flex-wrap gap-1.5">
                {HERO_PREVIEW_ROLES.map((role, idx) => (
                  <span
                    key={role}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      idx === 0
                        ? "bg-red-600 text-white"
                        : "bg-slate-800 text-slate-300 border border-slate-700"
                    }`}
                  >
                    {role}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Interactive 7-Role Portal Showcase */}
      <section id="roles" className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              7 Dedicated Portals. One Unified Campus.
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Select any role to see how CampusCore simplifies everyday Indian school workflows.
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
                {activeRole.key} Portal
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

            {/* Structured Role Dashboard Preview Card */}
            <div className="lg:col-span-5 rounded-2xl bg-slate-900 p-5 text-white shadow-lg space-y-3">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <p className="text-xs font-semibold text-slate-200">{activeRole.previewTitle}</p>
                <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  RBAC Active
                </span>
              </div>
              <div className="space-y-2.5">
                {activeRole.previewRows.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between rounded-xl bg-slate-800/90 px-3.5 py-2.5"
                  >
                    <div>
                      <p className="text-[11px] text-slate-400">{row.label}</p>
                      <p className="text-sm font-bold text-white">{row.value}</p>
                    </div>
                    <span className="text-[11px] font-medium text-emerald-300">{row.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Why Schools Switch to CampusCore */}
      <section id="features" className="py-16 sm:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Why Schools Switch to CampusCore
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Built specifically for Indian school operations—no steep learning curve, no fragmented spreadsheets.
            </p>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {WHY_SWITCH_FEATURES.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-slate-200 p-6 hover:border-red-300 hover:shadow-md transition-all bg-white"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Interactive Pricing & Student Calculator */}
      <section id="pricing" className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center space-y-3">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Simple INR Pricing &amp; Student Calculator
            </h2>
            <p className="text-sm text-slate-600">
              Every plan includes Free Excel Data Migration, Custom Subdomain, and Dedicated Staff Training.
            </p>
            <div className="inline-flex items-center rounded-full border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setAnnualBilling(true)}
                className={`rounded-full px-4 py-1.5 text-xs font-semibold cursor-pointer ${
                  annualBilling ? "bg-red-600 text-white" : "text-slate-600"
                }`}
              >
                Annual Billing (Best Value)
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

          {/* Range Slider (100 to 3,000 students) */}
          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                  School Pricing Calculator
                </p>
                <p className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                  {studentCountSlider.toLocaleString("en-IN")} Students · Plan:{" "}
                  <span className="text-red-600">{recommendedTier.name}</span>
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  ₹{perStudentRate} / student / {annualBilling ? "year" : "month"}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  ₹{estimatedTotal.toLocaleString("en-IN")}
                  <span className="text-xs font-medium text-slate-500">
                    /{annualBilling ? "year" : "month"}
                  </span>
                </p>
                <p className="text-xs font-semibold text-emerald-700">
                  Includes Free Excel Migration &amp; Staff Training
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
                <span>100</span>
                <span>1,000</span>
                <span>2,000</span>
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
                  <div className="flex items-center justify-between gap-2">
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
                  href="#book-demo"
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-sm font-semibold ${
                    tier.highlighted
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-slate-200 text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  Choose {tier.name}
                </a>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6a. Demo Lead Form (#book-demo) */}
      <section id="book-demo" className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 sm:p-8 shadow-sm">
            <div className="text-center max-w-2xl mx-auto mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 border border-red-100">
                <Sparkles className="h-3.5 w-3.5" /> Free Setup &amp; Excel Data Migration
              </span>
              <h2 className="mt-3 text-2xl font-bold text-slate-900">
                Book a Free Personalized Demo
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Share your school details below and we&apos;ll set up a live walkthrough tailored to your campus.
              </p>
            </div>

            {demoSuccess ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-center space-y-2">
                <CheckCircle2 className="h-7 w-7 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-emerald-900">{demoSuccess}</p>
              </div>
            ) : (
              <form onSubmit={handleDemoLeadSubmit} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name *</label>
                  <input
                    required
                    value={demoForm.contactName}
                    onChange={(e) => setDemoForm({ ...demoForm, contactName: e.target.value })}
                    placeholder="e.g. Dr. Rajesh Sharma"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">School Name *</label>
                  <input
                    required
                    value={demoForm.schoolName}
                    onChange={(e) => setDemoForm({ ...demoForm, schoolName: e.target.value })}
                    placeholder="e.g. Sunrise Public School"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">City *</label>
                  <input
                    required
                    value={demoForm.city}
                    onChange={(e) => setDemoForm({ ...demoForm, city: e.target.value })}
                    placeholder="e.g. Jaipur, Rajasthan"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Approx. Students *</label>
                  <input
                    type="number"
                    min={10}
                    required
                    value={demoForm.studentCount}
                    onChange={(e) => setDemoForm({ ...demoForm, studentCount: e.target.value })}
                    placeholder="e.g. 850"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    10-Digit Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    inputMode="numeric"
                    maxLength={14}
                    value={demoForm.phone}
                    onChange={(e) => setDemoForm({ ...demoForm, phone: e.target.value })}
                    placeholder="e.g. 9876543210"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>

                {demoError && (
                  <p className="sm:col-span-2 text-xs font-medium text-red-600">{demoError}</p>
                )}

                <div className="sm:col-span-2 flex justify-center pt-1">
                  <button
                    type="submit"
                    disabled={demoSubmitting}
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-8 py-3 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer shadow-sm"
                  >
                    {demoSubmitting ? "Submitting..." : "Book Free Demo"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* 6b. Principal FAQ Accordion */}
      <section id="faq" className="py-16 sm:py-20 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-3xl px-4 space-y-6">
          <h2 className="text-2xl font-bold text-center text-slate-900">
            Frequently Asked Questions by School Principals
          </h2>
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white">
            {FAQS.map((faq, idx) => (
              <div key={idx} className="p-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold text-slate-900 cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      openFaq === idx ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">{faq.a}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6c. Footer */}
      <footer className="border-t border-slate-200 bg-slate-950 text-slate-300 py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-white text-sm">
              <School className="h-4 w-4 text-red-500" /> CampusCore
            </div>
            <p className="text-slate-400">Operated by ABS Nexus Technologies</p>
            <a
              href="mailto:support@campuscore.website"
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white"
            >
              <Mail className="h-3.5 w-3.5 text-red-400" /> support@campuscore.website
            </a>
          </div>

          <div className="flex flex-wrap gap-5 font-medium">
            <Link href="/login" className="hover:text-white">Find School Portal</Link>
            <a href="https://demo.campuscore.website" target="_blank" rel="noopener noreferrer" className="hover:text-white">
              Live Demo
            </a>
            <Link href="/privacy" className="hover:text-white">Privacy</Link>
            <Link href="/terms" className="hover:text-white">Terms</Link>
            <Link href="/refund-policy" className="hover:text-white">Refund Policy</Link>
          </div>

          <p className="text-slate-500">
            © {new Date().getFullYear()} ABS Nexus Technologies. All rights reserved.
          </p>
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
