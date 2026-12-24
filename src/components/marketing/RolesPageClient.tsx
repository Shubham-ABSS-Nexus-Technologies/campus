"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight, Sparkles, X } from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { BrowserFrame } from "./BrowserFrame";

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
    primaryScreen: {
      src: "/images/marketing/screens/screen-admin.jpg",
      url: "sunrise.campuscore.website/admin",
      title: "Principal Command Center",
    },
    gallery: [
      { src: "/images/marketing/screens/screen-analytics.jpg", url: "/admin/analytics", label: "Principal Analytics" },
      { src: "/images/marketing/screens/screen-staff.jpg", url: "/admin/staff", label: "Staff & HR Directory" },
      { src: "/images/marketing/screens/screen-certificates.jpg", url: "/admin/certificates", label: "QR Certificates" },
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
    primaryScreen: {
      src: "/images/marketing/screens/screen-daybook.jpg",
      url: "sunrise.campuscore.website/accountant/daybook",
      title: "Counter Collection & Day-Book",
    },
    gallery: [
      { src: "/images/marketing/screens/screen-accountant.jpg", url: "/accountant", label: "Accounts Overview" },
      { src: "/images/marketing/screens/screen-accountant-fees.jpg", url: "/accountant/fees", label: "Fee Invoices" },
      { src: "/images/marketing/screens/screen-concessions.jpg", url: "/accountant/concessions", label: "Scholarships" },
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
    primaryScreen: {
      src: "/images/marketing/screens/screen-teacher-attendance.jpg",
      url: "sunrise.campuscore.website/teacher/attendance",
      title: "Teacher 30-Sec Attendance",
    },
    gallery: [
      { src: "/images/marketing/screens/screen-teacher.jpg", url: "/teacher", label: "Teacher Home" },
      { src: "/images/marketing/screens/screen-teacher-exams.jpg", url: "/teacher/exams", label: "Bulk Marks Entry" },
      { src: "/images/marketing/roles-classroom.jpg", url: "Classroom View", label: "Smart Classroom" },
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
    primaryScreen: {
      src: "/images/marketing/screens/screen-id-card.jpg",
      url: "sunrise.campuscore.website/student/id-card",
      title: "Digital Student ID Card",
    },
    gallery: [
      { src: "/images/marketing/screens/screen-student.jpg", url: "/student", label: "Student Dashboard" },
      { src: "/images/marketing/screens/screen-student-exams.jpg", url: "/student/exams", label: "Results & Charts" },
      { src: "/images/marketing/screens/screen-student-library.jpg", url: "/student/library", label: "Library Books" },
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
    primaryScreen: {
      src: "/images/marketing/screens/screen-parent.jpg",
      url: "sunrise.campuscore.website/parent",
      title: "Parent Family Dashboard",
    },
    gallery: [
      { src: "/images/marketing/screens/screen-parent-fees.jpg", url: "/parent/fees", label: "Online Fee Payment" },
      { src: "/images/marketing/screens/screen-parent-gatepass.jpg", url: "/parent/gatepass", label: "Gate Pass Request" },
      { src: "/images/marketing/home/home-fees-upi.jpg", url: "UPI Payment", label: "Parent Home Flow" },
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
    primaryScreen: {
      src: "/images/marketing/screens/screen-warden.jpg",
      url: "sunrise.campuscore.website/ops/hostel",
      title: "Hostel & Warden Desk",
    },
    gallery: [
      { src: "/images/marketing/home/home-hostel.jpg", url: "Hostel Block", label: "Hostel Facilities" },
      { src: "/images/marketing/screens/screen-parent-gatepass.jpg", url: "/parent/gatepass", label: "Outpass Requests" },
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
    primaryScreen: {
      src: "/images/marketing/screens/screen-gatekeeper.jpg",
      url: "sunrise.campuscore.website/gatekeeper",
      title: "Gatekeeper Verification Desk",
    },
    gallery: [
      { src: "/images/marketing/home/home-gatekeeper.jpg", url: "Campus Gate", label: "Security Gate Flow" },
      { src: "/images/marketing/screens/screen-id-card.jpg", url: "/student/id-card", label: "QR ID Verification" },
    ],
  },
];

export function RolesPageClient() {
  const [activeRole, setActiveRole] = useState(ROLES_SHOWCASE[0]);
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  return (
    <MarketingShell>
      <section className="bg-slate-950 text-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> 7 Role-Based Portals
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              One Platform. Purpose-Built Portals for Every Campus Role.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl">
              From Principal &amp; Accountant to Teachers, Parents, Students, Wardens, and Gatekeepers—switch tabs below to inspect real screenshots of every dashboard.
            </p>
          </div>
          <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-700">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/marketing/roles-classroom.jpg"
              alt="Indian teacher using digital tablet in classroom"
              className="h-56 w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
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

          <div className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-8">
            <div className="grid gap-8 lg:grid-cols-12 items-center">
              <div className="lg:col-span-5 space-y-4">
                <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600">
                  {activeRole.key} Portal
                </span>
                <h2 className="text-xl sm:text-2xl font-bold text-slate-900">{activeRole.title}</h2>
                <p className="text-sm text-slate-600 leading-relaxed">{activeRole.desc}</p>
                <div className="space-y-2.5 pt-1">
                  {activeRole.bullets.map((b, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 flex flex-wrap gap-3">
                  <a
                    href="https://demo.campuscore.website"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-red-700"
                  >
                    Try {activeRole.key} Live <ArrowRight className="h-4 w-4" />
                  </a>
                  <Link
                    href="/book-demo"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Book Demo
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-7">
                <BrowserFrame
                  src={activeRole.primaryScreen.src}
                  alt={activeRole.primaryScreen.title}
                  urlLabel={activeRole.primaryScreen.url}
                  onZoom={() =>
                    setLightbox({
                      src: activeRole.primaryScreen.src,
                      title: `${activeRole.primaryScreen.title} (${activeRole.primaryScreen.url})`,
                    })
                  }
                />
              </div>
            </div>

            <div className="border-t border-slate-100 pt-6 space-y-4">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                More {activeRole.key} Screens (Click to Expand)
              </p>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {activeRole.gallery.map((g) => (
                  <div key={g.src} className="space-y-2">
                    <BrowserFrame
                      src={g.src}
                      alt={g.label}
                      urlLabel={g.url}
                      onZoom={() => setLightbox({ src: g.src, title: `${g.label} (${g.url})` })}
                    />
                    <p className="text-xs font-semibold text-slate-800 px-1">{g.label}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-5xl rounded-2xl border border-slate-700 bg-slate-900 p-3 shadow-2xl"
          >
            <div className="flex items-center justify-between px-2 pb-2.5 text-xs text-slate-200">
              <span className="font-semibold truncate">{lightbox.title}</span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-red-600 hover:text-white cursor-pointer"
                aria-label="Close preview"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightbox.src}
              alt={lightbox.title}
              className="w-full max-h-[80vh] rounded-xl object-contain bg-white"
            />
          </div>
        </div>
      )}
    </MarketingShell>
  );
}
