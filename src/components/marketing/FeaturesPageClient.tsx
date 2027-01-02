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
  ChevronDown,
  Database,
  Download,
  ExternalLink,
  FileCheck2,
  Headphones,
  Laptop,
  Lock,
  QrCode,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { ScrollReveal } from "./MotionPrimitives";
import { FEATURES_FAQS } from "@/lib/seo/marketing-faqs";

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
}

const FEATURE_SPOTLIGHTS: FeatureSpotlight[] = [
  {
    id: "white-label",
    category: "ADMIN",
    badge: "White-Label Identity",
    title: "Your Own Branded School Portal & Custom Login Screen",
    subtitle:
      "Parents, students, and staff log in on yourschool.campuscore.website—featuring your official school logo, campus background photo, and brand colors.",
    image: "/images/marketing/hero-campus.jpg",
    imageAlt: "Indian school principal reviewing CampusCore portal",
    points: [
      "Custom school subdomain provisioned in under 24 hours",
      "Your School Logo, Campus Photo & Brand Colors on login",
      "Zero third-party branding on student ID cards & report cards",
      "Optional custom domain CNAME support (e.g. erp.yourschool.in)",
    ],
  },
  {
    id: "excel-import",
    category: "ADMIN",
    badge: "24-Hour Onboarding",
    title: "Unified Bulk Excel Import + Failed Rows Error Report",
    subtitle:
      "Migrate your school in minutes. Download formatted .xlsx templates for Students, Staff, Classes, Fees, Library, Hostel & Transport—upload up to 2,000 rows cleanly.",
    image: "/images/marketing/features-excel.jpg",
    imageAlt: "Excel spreadsheet flowing into organized school cards",
    points: [
      "Upload up to 2,000 rows per Excel (.xlsx / .xls / .csv) batch",
      "Valid rows save immediately without crashing on single typos",
      "Instant summary showing Total, Added, and Failed row counts",
      "1-Click Failed Rows Report (.xlsx) for quick fixes and re-upload",
    ],
  },
  {
    id: "fee-daybook",
    category: "FINANCE",
    badge: "Zero-Leakage Finance",
    title: "UPI Online Fees, Concessions & Accountant Daily Daybook",
    subtitle:
      "Parents pay via UPI/Cards from home while your fee counter records Cash, Cheque & Counter UPI receipts into a balanced daily Daybook.",
    image: "/images/marketing/home/home-accountant.jpg",
    imageAlt: "School accountant managing fee counter",
    secondaryImage: "/images/marketing/home/home-fees-upi.jpg",
    secondaryAlt: "Indian parent paying school fees via UPI at home",
    points: [
      "Automated class-wise fee invoices + sibling & scholarship concessions",
      "Online UPI/Card payments with instant email & PDF receipts",
      "Offline Counter Desk (Cash / Cheque / Counter UPI) with reference tracking",
      "Daily Accountant Daybook with 1-click Excel/CSV reconciliation",
    ],
  },
  {
    id: "attendance-classroom",
    category: "ACADEMICS",
    badge: "30-Sec Classroom Flow",
    title: "Instant Attendance, Timetable & Bulk Marks Entry",
    subtitle:
      "Replace paper attendance registers with fast mobile & tablet workflows. Notify parents automatically when a student is absent.",
    image: "/images/marketing/roles-classroom.jpg",
    imageAlt: "Teacher marking digital attendance in classroom",
    points: [
      "Mark entire class Present in 1 tap and toggle Absent/Late exceptions",
      "Clash-free weekly timetable builder with teacher conflict checks",
      "Bulk exam marks entry with automatic CBSE/ICSE 8-point grading",
      "Share syllabus notes, worksheets & grade homework online",
    ],
  },
  {
    id: "exams-certificates",
    category: "ACADEMICS",
    badge: "Exams, CBT & Certificates",
    title: "NEP 2020 Report Cards, Online Quizzes & QR Certificates",
    subtitle:
      "Publish error-free marksheets, conduct timed computer-lab MCQ tests, and issue verifiable Transfer, Bonafide & Character certificates.",
    image: "/images/marketing/home/home-report-card.jpg",
    imageAlt: "Principal reviewing student NEP 2020 report card",
    secondaryImage: "/images/marketing/home/home-computer-lab.jpg",
    secondaryAlt: "Students taking online test in school computer lab",
    points: [
      "Print-ready NEP 2020 Report Cards & College SGPA/CGPA transcripts",
      "Timed Online MCQ Quizzes with instant auto-grading",
      "Official TC, Bonafide & Character certificates with QR verification",
      "1-Click PDF printing for student ID cards and report cards",
    ],
  },
  {
    id: "campus-ops",
    category: "CAMPUS",
    badge: "Library, Bus, Hostel & Gate",
    title: "Complete Campus Safety, Hostel, Library & Transport Desk",
    subtitle:
      "Connect every physical checkpoint on campus—from morning school bus routes and library circulation to hostel outpasses and gate security.",
    image: "/images/marketing/home/home-transport-bus.jpg",
    imageAlt: "School bus arriving at school campus gate",
    secondaryImage: "/images/marketing/home/home-gatekeeper.jpg",
    secondaryAlt: "School security guard checking campus pass",
    points: [
      "Bus route directory with driver contact, vehicle number & stops",
      "ISBN library catalog, issue/return tracker & automatic overdue fines",
      "Hostel block/room bed allocation + digital student outpass approvals",
      "Gatekeeper QR pass verification with Exit & Return timestamps",
    ],
  },
  {
    id: "rollover-security",
    category: "ADMIN",
    badge: "Rollover & Data Vault",
    title: "1-Click Academic Year Rollover, Alumni & Daily Backups",
    subtitle:
      "Promote classes seamlessly at year-end, graduate senior batches into your Alumni Directory, and protect every byte with AES-256 encryption.",
    image: "/images/marketing/about-security.jpg",
    imageAlt: "Cloud security shield protecting encrypted school data",
    secondaryImage: "/images/marketing/home/home-hostel.jpg",
    secondaryAlt: "Clean modern school hostel campus room",
    points: [
      "Batch promote students across academic sessions preserving history",
      "Auto-graduate senior batches into a searchable Alumni Directory",
      "AES-256-GCM field encryption + immutable compliance audit logs",
      "Strict school_id tenant isolation + automated daily backups",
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
  { icon: ShieldCheck, label: "Role-Based Access", desc: "Granular permissions tailored for every campus staff role." },
  { icon: Download, label: "1-Click Data Export", desc: "Download Excel/CSV rosters, daybooks & backups anytime." },
  { icon: Lock, label: "Email OTP & 2FA", desc: "Secure password reset & optional 2-factor authentication." },
  { icon: Headphones, label: "Staff Training Included", desc: "Dedicated onboarding for clerks, teachers & accountants." },
];

export function FeaturesPageClient() {
  const [filter, setFilter] = useState<Category>("ALL");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const visibleSpotlights =
    filter === "ALL"
      ? FEATURE_SPOTLIGHTS
      : FEATURE_SPOTLIGHTS.filter((item) => item.category === filter);

  return (
    <MarketingShell>
      {/* Hero Banner with Ambient Glow & Glass Buttons */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-14 sm:py-16">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-20 right-10 h-72 w-72 rounded-full bg-red-600/20 blur-3xl"
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> Complete School &amp; College ERP Suite
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Every Feature Designed for Real Indian School Workflows
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              From white-label login branding and 2,000-row Excel uploads to Counter Fee Daybooks, QR Gate Passes, and NEP 2020 Report Cards—see everything included for your campus.
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Live Sandbox <ExternalLink className="h-4 w-4" />
              </a>
              <Link
                href="/book-demo"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-2 gap-3 animate-fade-slide-up" style={{ animationDelay: "120ms" }}>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/features-excel.jpg"
                alt="Excel spreadsheet to digital ERP cards"
                className="h-44 sm:h-52 w-full object-cover"
              />
            </div>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-report-card.jpg"
                alt="Principal reviewing report cards"
                className="h-44 sm:h-52 w-full object-cover"
              />
            </div>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/home/home-library.jpg"
                alt="Modern school library"
                className="h-36 sm:h-40 w-full object-cover"
              />
            </div>
            <div className="premium-card overflow-hidden rounded-2xl border border-white/15 bg-white">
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

      {/* Frosted Glass Filter Bar */}
      <section className="border-b border-slate-200/80 bg-white/85 backdrop-blur-lg sticky top-16 z-30">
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
                className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-200 cursor-pointer ${
                  filter === key
                    ? "glass-btn-primary text-white"
                    : "glass-btn-light text-slate-700"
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

      {/* Alternating Deep-Dive Visual Showcase with ScrollReveal */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          {visibleSpotlights.map((item, idx) => {
            const reverse = idx % 2 === 1;
            return (
              <ScrollReveal key={item.id} delayMs={60}>
                <div className="premium-card rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs grid gap-8 lg:grid-cols-12 items-center">
                  <div className={`lg:col-span-6 ${reverse ? "lg:order-2" : ""}`}>
                    {item.secondaryImage ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.image}
                            alt={item.imageAlt}
                            loading="lazy"
                            decoding="async"
                            className="h-56 sm:h-64 w-full object-cover hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={item.secondaryImage}
                            alt={item.secondaryAlt ?? item.title}
                            loading="lazy"
                            decoding="async"
                            className="h-56 sm:h-64 w-full object-cover hover:scale-105 transition-transform duration-500"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={item.image}
                          alt={item.imageAlt}
                          loading="lazy"
                          decoding="async"
                          className="h-64 sm:h-72 w-full object-cover hover:scale-105 transition-transform duration-500"
                        />
                      </div>
                    )}
                  </div>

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
                      <Link
                        href="/book-demo"
                        className="glass-btn-primary inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-white"
                      >
                        Book Live Walkthrough <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            );
          })}
        </div>
      </section>

      {/* Complete 12-Module Grid */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Plus Everything Else Your Campus Runs On
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Every module works together inside your school&apos;s private tenant portal.
            </p>
          </ScrollReveal>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {EXTRA_MODULES.map((mod, idx) => {
              const Icon = mod.icon;
              return (
                <ScrollReveal key={mod.label} delayMs={(idx % 4) * 60}>
                  <div className="premium-card h-full rounded-2xl border border-slate-200 p-5 hover:border-red-300 bg-white">
                    <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{mod.label}</h3>
                    <p className="mt-1 text-xs text-slate-600 leading-relaxed">{mod.desc}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-6">
          <ScrollReveal className="text-center space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="text-sm text-slate-600">
              Answers about CampusCore portals, Excel migration, online UPI fee settlement, and security.
            </p>
          </ScrollReveal>

          <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white shadow-xs">
            {FEATURES_FAQS.map((faq, idx) => (
              <div key={faq.q} className="p-5">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 text-left text-sm font-semibold text-slate-900 cursor-pointer"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-300 ${
                      openFaq === idx ? "rotate-180 text-red-600" : ""
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed animate-fade-slide-up">
                    {faq.a}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
