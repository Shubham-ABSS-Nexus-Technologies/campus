"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Sparkles,
  X,
  Images,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { BrowserFrame } from "./BrowserFrame";

type Category = "ALL" | "ADMIN" | "FINANCE" | "ACADEMICS" | "CAMPUS";

interface FeatureSpotlight {
  id: string;
  category: Exclude<Category, "ALL">;
  badge: string;
  title: string;
  subtitle: string;
  screenImage: string;
  screenUrl: string;
  photoImage: string;
  photoAlt: string;
  points: string[];
}

const FEATURE_SPOTLIGHTS: FeatureSpotlight[] = [
  {
    id: "white-label",
    category: "ADMIN",
    badge: "White-Label Identity",
    title: "Your Own Branded School Portal & Custom Login Screen",
    subtitle:
      "Every school runs on its own subdomain (yourschool.campuscore.website) displaying your official school logo, campus photo background, and primary brand colors.",
    screenImage: "/images/marketing/screens/screen-login.jpg",
    screenUrl: "sunrise.campuscore.website/login",
    photoImage: "/images/marketing/screens/screen-settings.jpg",
    photoAlt: "School Profile and Branding Settings",
    points: [
      "Custom school subdomain provisioned in under 24 hours",
      "Upload School Logo, Campus Login Background Photo & Brand Color",
      "Zero third-party branding on student digital IDs & report cards",
      "Optional custom domain CNAME support (e.g. erp.yourschool.in)",
    ],
  },
  {
    id: "excel-import",
    category: "ADMIN",
    badge: "24-Hour Onboarding",
    title: "Unified Bulk Excel Import + Failed Rows Error Report",
    subtitle:
      "Download formatted .xlsx templates for Students, Staff, Classes, Fees, Library, Hostel & Transport—upload up to 2,000 rows and get a Failed Rows Excel report for any typos.",
    screenImage: "/images/marketing/screens/screen-import.jpg",
    screenUrl: "sunrise.campuscore.website/admin/import",
    photoImage: "/images/marketing/features-excel.jpg",
    photoAlt: "Excel spreadsheet to digital school ERP records",
    points: [
      "Upload up to 2,000 rows per Excel (.xlsx / .xls / .csv) batch cleanly",
      "Valid rows save immediately without aborting if one row has an error",
      "Instant Total, Added (Green), and Failed (Red) summary counters",
      "1-Click Download Failed Rows Report (.xlsx) with Error Reason column",
    ],
  },
  {
    id: "fee-daybook",
    category: "FINANCE",
    badge: "Zero-Leakage Finance",
    title: "UPI Online Fees, Concessions & Accountant Daily Daybook",
    subtitle:
      "Parents pay via Razorpay UPI/Cards from home while your fee clerk records Cash, Cheque & Counter UPI receipts into a live Accountant Daybook.",
    screenImage: "/images/marketing/screens/screen-daybook.jpg",
    screenUrl: "sunrise.campuscore.website/accountant/daybook",
    photoImage: "/images/marketing/screens/screen-concessions.jpg",
    photoAlt: "Fee Concessions and Scholarships screen",
    points: [
      "Automated class-wise fee invoices + sibling & scholarship concessions",
      "Razorpay UPI/Card online payment with instant email & PDF receipts",
      "Offline Counter Desk (Cash / Cheque / Counter UPI) with reference tracking",
      "Daily Accountant Daybook with 1-click Excel/CSV export",
    ],
  },
  {
    id: "attendance-classroom",
    category: "ACADEMICS",
    badge: "30-Sec Classroom Flow",
    title: "Instant Attendance, Timetable & Bulk Marks Entry",
    subtitle:
      "Replace paper attendance registers with fast mobile & tablet workflows. Notify parents automatically and compute CBSE/ICSE grades in seconds.",
    screenImage: "/images/marketing/screens/screen-teacher-attendance.jpg",
    screenUrl: "sunrise.campuscore.website/teacher/attendance",
    photoImage: "/images/marketing/screens/screen-teacher-exams.jpg",
    photoAlt: "Teacher Bulk Exam Marks Entry screen",
    points: [
      "Mark entire class Present in 1 tap and toggle Absent/Late exceptions",
      "Clash-free weekly timetable builder with teacher conflict detection",
      "Spreadsheet-style bulk marks entry with automatic CBSE/ICSE grading",
      "AI Academic Co-Pilot generates Bloom's Taxonomy question papers",
    ],
  },
  {
    id: "exams-certificates",
    category: "ACADEMICS",
    badge: "Certificates & Digital IDs",
    title: "Verifiable Certificates (TC / Bonafide) & QR Digital ID Cards",
    subtitle:
      "Issue official print-ready Transfer, Bonafide & Character certificates plus smart Student ID cards—each verified by a live public QR page.",
    screenImage: "/images/marketing/screens/screen-certificates.jpg",
    screenUrl: "sunrise.campuscore.website/admin/certificates",
    photoImage: "/images/marketing/screens/screen-id-card.jpg",
    photoAlt: "Digital Student ID Card with QR verification",
    points: [
      "Auto-generated serial numbers & school letterhead print templates",
      "Public QR verification URL confirms certificate & student ID authenticity",
      "Student & parent self-service certificate requests with Admin approval",
      "1-Click PDF printing with automatic navbar hiding",
    ],
  },
  {
    id: "campus-ops",
    category: "CAMPUS",
    badge: "Library, Bus, Hostel & Gate",
    title: "Complete Campus Safety, Hostel, Library & Transport Desk",
    subtitle:
      "Connect every physical checkpoint on campus—from bus route tracking and ISBN library books to hostel outpasses and gatekeeper QR checks.",
    screenImage: "/images/marketing/screens/screen-transport.jpg",
    screenUrl: "sunrise.campuscore.website/admin/transport",
    photoImage: "/images/marketing/screens/screen-gatekeeper.jpg",
    photoAlt: "Gatekeeper live QR gate pass verification",
    points: [
      "Bus route fleet directory with driver contact, vehicle number & stops",
      "ISBN library catalog, issue/return tracker & automatic overdue fines",
      "Hostel block/room bed allocation + digital student outpass workflow",
      "Gatekeeper live GP-XXXXXX QR verification with Exit/Return timestamps",
    ],
  },
  {
    id: "rollover-analytics",
    category: "ADMIN",
    badge: "Rollover & Analytics",
    title: "1-Click Academic Year Rollover, Alumni Network & Principal Analytics",
    subtitle:
      "Promote classes seamlessly at year-end, graduate senior batches into your Alumni Directory, and monitor school-wide defaulters from one screen.",
    screenImage: "/images/marketing/screens/screen-promotion.jpg",
    screenUrl: "sunrise.campuscore.website/admin/promotion",
    photoImage: "/images/marketing/screens/screen-analytics.jpg",
    photoAlt: "Principal Analytics and Fee Defaulters",
    points: [
      "Batch promote students across academic sessions preserving full history",
      "Auto-graduate final-year batches into a searchable Alumni Directory",
      "Principal Analytics tracks collection %, class attendance & defaulters",
      "1-Click Alumni Career profile updates & batch directory",
    ],
  },
];

const ALL_ERP_SCREENS = [
  { title: "Principal Command Center", url: "sunrise.campuscore.website/admin", src: "/images/marketing/screens/screen-admin.jpg", cat: "ADMIN" },
  { title: "Principal Analytics & Defaulters", url: "sunrise.campuscore.website/admin/analytics", src: "/images/marketing/screens/screen-analytics.jpg", cat: "ADMIN" },
  { title: "White-Label Tenant Login", url: "sunrise.campuscore.website/login", src: "/images/marketing/screens/screen-login.jpg", cat: "ADMIN" },
  { title: "Bulk Excel Importer", url: "sunrise.campuscore.website/admin/import", src: "/images/marketing/screens/screen-import.jpg", cat: "ADMIN" },
  { title: "Academic Year Promotion", url: "sunrise.campuscore.website/admin/promotion", src: "/images/marketing/screens/screen-promotion.jpg", cat: "ADMIN" },
  { title: "Alumni Network Directory", url: "sunrise.campuscore.website/alumni", src: "/images/marketing/screens/screen-alumni.jpg", cat: "ADMIN" },
  { title: "Admissions & Enquiry CRM", url: "sunrise.campuscore.website/admin/admissions", src: "/images/marketing/screens/screen-admissions.jpg", cat: "ADMIN" },
  { title: "Staff, HR & Leave Desk", url: "sunrise.campuscore.website/admin/staff", src: "/images/marketing/screens/screen-staff.jpg", cat: "ADMIN" },
  { title: "Academics & Subjects", url: "sunrise.campuscore.website/admin/academics", src: "/images/marketing/screens/screen-academics.jpg", cat: "ACADEMICS" },
  { title: "Weekly Timetable Builder", url: "sunrise.campuscore.website/admin/timetable", src: "/images/marketing/screens/screen-timetable.jpg", cat: "ACADEMICS" },
  { title: "Exam Schedules & Setup", url: "sunrise.campuscore.website/admin/exams", src: "/images/marketing/screens/screen-admin-exams.jpg", cat: "ACADEMICS" },
  { title: "AI Academic Co-Pilot", url: "sunrise.campuscore.website/admin/ai-assistant", src: "/images/marketing/screens/screen-ai-assistant.jpg", cat: "ACADEMICS" },
  { title: "Accountant Overview", url: "sunrise.campuscore.website/accountant", src: "/images/marketing/screens/screen-accountant.jpg", cat: "FINANCE" },
  { title: "Fee Structures & Invoices", url: "sunrise.campuscore.website/accountant/fees", src: "/images/marketing/screens/screen-accountant-fees.jpg", cat: "FINANCE" },
  { title: "Counter Collection & Day-Book", url: "sunrise.campuscore.website/accountant/daybook", src: "/images/marketing/screens/screen-daybook.jpg", cat: "FINANCE" },
  { title: "Fee Concessions & Scholarships", url: "sunrise.campuscore.website/accountant/concessions", src: "/images/marketing/screens/screen-concessions.jpg", cat: "FINANCE" },
  { title: "30-Sec Teacher Attendance", url: "sunrise.campuscore.website/teacher/attendance", src: "/images/marketing/screens/screen-teacher-attendance.jpg", cat: "ACADEMICS" },
  { title: "Teacher Bulk Marks Entry", url: "sunrise.campuscore.website/teacher/exams", src: "/images/marketing/screens/screen-teacher-exams.jpg", cat: "ACADEMICS" },
  { title: "Student Digital ID Card", url: "sunrise.campuscore.website/student/id-card", src: "/images/marketing/screens/screen-id-card.jpg", cat: "CAMPUS" },
  { title: "Student Results & Analytics", url: "sunrise.campuscore.website/student/exams", src: "/images/marketing/screens/screen-student-exams.jpg", cat: "ACADEMICS" },
  { title: "Library Circulation", url: "sunrise.campuscore.website/admin/library", src: "/images/marketing/screens/screen-library.jpg", cat: "CAMPUS" },
  { title: "Transport & Bus Fleet", url: "sunrise.campuscore.website/admin/transport", src: "/images/marketing/screens/screen-transport.jpg", cat: "CAMPUS" },
  { title: "Hostel & Warden Desk", url: "sunrise.campuscore.website/ops/hostel", src: "/images/marketing/screens/screen-warden.jpg", cat: "CAMPUS" },
  { title: "Gatekeeper QR Verification", url: "sunrise.campuscore.website/gatekeeper", src: "/images/marketing/screens/screen-gatekeeper.jpg", cat: "CAMPUS" },
];

export function FeaturesPageClient() {
  const [filter, setFilter] = useState<Category>("ALL");
  const [lightbox, setLightbox] = useState<{ src: string; title: string } | null>(null);

  const visibleSpotlights =
    filter === "ALL"
      ? FEATURE_SPOTLIGHTS
      : FEATURE_SPOTLIGHTS.filter((item) => item.category === filter);

  const visibleScreens =
    filter === "ALL"
      ? ALL_ERP_SCREENS
      : ALL_ERP_SCREENS.filter((item) => item.cat === filter);

  return (
    <MarketingShell>
      {/* Hero Banner */}
      <section className="bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> Real Live Product Screenshots
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Inside CampusCore ERP — Built for Real Indian Schools
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              See the actual software your Principal, Accountant, Teachers, and Parents will use every day. Click any screen below to inspect it in full HD.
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

          <div className="lg:col-span-7">
            <BrowserFrame
              src="/images/marketing/screens/screen-admin.jpg"
              alt="Principal Command Center"
              urlLabel="sunrise.campuscore.website/admin"
              onZoom={() =>
                setLightbox({
                  src: "/images/marketing/screens/screen-admin.jpg",
                  title: "Principal Command Center — sunrise.campuscore.website/admin",
                })
              }
            />
          </div>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="border-b border-slate-200 bg-white sticky top-16 z-30">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {(
              [
                ["ALL", "All Modules"],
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
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Images className="h-3.5 w-3.5 text-red-600" />
            {visibleScreens.length} live ERP screens shown
          </span>
        </div>
      </section>

      {/* Alternating Deep-Dive Feature Spotlights with Real Browser Screens */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-14">
          {visibleSpotlights.map((item, idx) => {
            const reverse = idx % 2 === 1;
            return (
              <div
                key={item.id}
                className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs grid gap-8 lg:grid-cols-12 items-center"
              >
                <div className={`lg:col-span-7 space-y-4 ${reverse ? "lg:order-2" : ""}`}>
                  <BrowserFrame
                    src={item.screenImage}
                    alt={item.title}
                    urlLabel={item.screenUrl}
                    onZoom={() =>
                      setLightbox({
                        src: item.screenImage,
                        title: `${item.title} (${item.screenUrl})`,
                      })
                    }
                  />
                  <div
                    onClick={() =>
                      setLightbox({
                        src: item.photoImage,
                        title: item.photoAlt,
                      })
                    }
                    className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-3 cursor-zoom-in hover:border-red-300 transition-colors"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.photoImage}
                      alt={item.photoAlt}
                      className="h-16 w-28 rounded-xl object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{item.photoAlt}</p>
                      <p className="text-[11px] text-slate-500">
                        Click any screenshot or companion preview to expand full-size HD view
                      </p>
                    </div>
                  </div>
                </div>

                <div className={`lg:col-span-5 space-y-5 ${reverse ? "lg:order-1" : ""}`}>
                  <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
                    {item.badge}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-sm text-slate-600 leading-relaxed">{item.subtitle}</p>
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
                      Book Walkthrough
                    </Link>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Complete 24-Screen Visual Gallery */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600">
              Complete ERP Gallery
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
              Explore Every Screen Before You Book a Demo
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Click any module screenshot below to inspect it in full-screen high resolution.
            </p>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visibleScreens.map((sc) => (
              <div key={sc.src} className="space-y-2.5">
                <BrowserFrame
                  src={sc.src}
                  alt={sc.title}
                  urlLabel={sc.url}
                  onZoom={() => setLightbox({ src: sc.src, title: `${sc.title} (${sc.url})` })}
                />
                <div className="flex items-center justify-between px-1">
                  <p className="text-sm font-bold text-slate-900">{sc.title}</p>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {sc.cat}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Fullscreen Lightbox Modal */}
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
