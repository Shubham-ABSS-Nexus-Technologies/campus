"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, ArrowRight, Sparkles } from "lucide-react";
import { MarketingShell } from "./MarketingShell";

const ROLES_SHOWCASE = [
  {
    key: "School Admin",
    title: "Principal & School Admin Command Center",
    desc: "Control admissions, classes, staff, fees, and compliance from your own branded subdomain (yourschool.campuscore.website).",
    image: "/images/marketing/hero-campus.jpg",
    imageAlt: "Principal and administrator reviewing school metrics",
    bullets: [
      "Onboard 2,000+ students & staff in 1 click from Excel with error reports",
      "1-Click Academic Year Rollover & Alumni Directory graduation",
      "Issue QR-verified TC, Bonafide & Character certificates in seconds",
      "Monitor live fee collections, daily attendance & audit logs",
    ],
  },
  {
    key: "Accountant",
    title: "Zero-Leakage Fee Desk, Concessions & Daybook",
    desc: "Eliminate manual fee registers with automated class-wise fee structures, scholarship concessions, online UPI, and daily Daybook reports.",
    image: "/images/marketing/home/home-accountant.jpg",
    imageAlt: "School accountant managing fee counter",
    bullets: [
      "Fee Concessions & sibling scholarships tracked with approval trail",
      "Accept UPI, Cards, Cash & Cheque with instant PDF & email receipts",
      "Daily Counter Collection Daybook with 1-click Excel/CSV export",
      "Real-time pending dues & automated parent fee reminders",
    ],
  },
  {
    key: "Teacher",
    title: "30-Second Classroom, Attendance & Marks Suite",
    desc: "Save teachers 6+ hours every week by replacing paper registers with fast mobile-ready attendance, homework, and marks entry.",
    image: "/images/marketing/roles-classroom.jpg",
    imageAlt: "Teacher marking digital attendance in classroom",
    bullets: [
      "1-tap Present/Absent/Late attendance with instant parent alerts",
      "Bulk exam marks entry with auto CBSE/ICSE 8-point grading",
      "Upload study materials, worksheets & grade homework online",
      "Manage weekly class timetables & student leave approvals",
    ],
  },
  {
    key: "Student",
    title: "Digital Student Portal, ID Card & Report Cards",
    desc: "Give students a clean, modern portal for daily timetables, attendance tracking, downloadable report cards, and verified digital ID cards.",
    image: "/images/marketing/home/home-computer-lab.jpg",
    imageAlt: "Students taking online exam in computer lab",
    bullets: [
      "Verified Digital Student ID Card with QR authenticity check",
      "View monthly attendance %, daily timetable & homework deadlines",
      "Download printable NEP 2020 Report Cards & exam admit cards",
      "Track issued library books, bus route & request Bonafide certificates",
    ],
  },
  {
    key: "Parent",
    title: "Transparent Parent Portal & 1-Click Fee Pay",
    desc: "Keep parents informed and build trust with instant absence alerts, homework visibility, transport details, and online UPI fee payments.",
    image: "/images/marketing/home/home-fees-upi.jpg",
    imageAlt: "Parent paying school fees via UPI on smartphone",
    bullets: [
      "Pay school fees online via UPI/Card & download receipts anytime",
      "Instant visibility into daily attendance & teacher remarks",
      "Request early-leave Gate Passes & submit student leave notes",
      "Switch between multiple children under a single parent login",
    ],
  },
  {
    key: "Warden",
    title: "Hostel Room Allocation & Outpass Approvals",
    desc: "Manage residential blocks, room capacities, bed allocations, and student hostel gate pass requests cleanly from one desk.",
    image: "/images/marketing/home/home-hostel.jpg",
    imageAlt: "Modern school hostel room",
    bullets: [
      "Bulk import hostel blocks & rooms via Excel in seconds",
      "Track real-time bed occupancy & vacant slots per block",
      "Approve or reject student/parent hostel outpass requests",
      "Maintain digital hostel register synced with Gatekeeper logs",
    ],
  },
  {
    key: "Gatekeeper",
    title: "Live Gate Pass Verification & Visitor Log",
    desc: "Strengthen campus safety with instant QR Gate Pass verification, student pickup checks, and digital visitor entry/exit logs.",
    image: "/images/marketing/home/home-gatekeeper.jpg",
    imageAlt: "School security guard checking pass at gate",
    bullets: [
      "Verify GP-XXXXXX Gate Pass QR codes before student exit",
      "Record exact Exit & Return timestamps synced to parents & warden",
      "Log walk-in visitors, parents & delivery entries with ID check",
      "Prevent duplicate or expired pass usage automatically",
    ],
  },
];

export function RolesPageClient() {
  const [activeRole, setActiveRole] = useState(ROLES_SHOWCASE[0]);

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
              From Principal &amp; Accountant to Teachers, Parents, Students, Wardens, and Gatekeepers—every user gets a private, permission-controlled workspace.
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

          <div className="mx-auto max-w-5xl rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-6 space-y-4">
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
                <Link
                  href="/book-demo"
                  className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-red-700"
                >
                  Book {activeRole.key} Demo <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={activeRole.image}
                alt={activeRole.imageAlt}
                className="h-64 sm:h-80 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
