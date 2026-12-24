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
              From Principal &amp; Accountant to Teachers, Parents, Students, Wardens, and Gatekeepers—every user gets a clean, permission-controlled workspace.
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

          <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm grid gap-8 lg:grid-cols-12 items-center">
            <div className="lg:col-span-7 space-y-4">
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
                  Try {activeRole.key} in Live Demo <ArrowRight className="h-4 w-4" />
                </a>
                <Link
                  href="/book-demo"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Schedule Walkthrough
                </Link>
              </div>
            </div>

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
    </MarketingShell>
  );
}
