"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Headphones,
  Sparkles,
  MessageCircle,
  ChevronDown,
  ShieldCheck,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { AnimatedStat, ScrollReveal } from "./MotionPrimitives";

const CAMPUS_MODULES_GALLERY = [
  {
    title: "1-Click Excel Bulk Import",
    tag: "Onboarding",
    desc: "Upload 2,000+ students, staff, classes & fees from Excel with an instant Failed Rows Report.",
    image: "/images/marketing/features-excel.jpg",
    href: "/features",
  },
  {
    title: "30-Sec Smart Attendance",
    tag: "Teachers",
    desc: "Fast mobile & tablet attendance marking with instant absent notifications to parents.",
    image: "/images/marketing/roles-classroom.jpg",
    href: "/roles",
  },
  {
    title: "Accountant Fee & Daybook",
    tag: "Finance",
    desc: "Zero-leakage Cash, Cheque & Counter UPI receipts with daily Daybook & concession tracking.",
    image: "/images/marketing/home/home-accountant.jpg",
    href: "/roles",
  },
  {
    title: "Parent UPI Fee Payments",
    tag: "Parents",
    desc: "Parents pay school fees from home via UPI/Card and download official PDF receipts.",
    image: "/images/marketing/home/home-fees-upi.jpg",
    href: "/roles",
  },
  {
    title: "NEP 2020 Report Cards",
    tag: "Examinations",
    desc: "Auto CBSE/ICSE 8-point grading, bulk marks entry & printable Holistic Progress Cards.",
    image: "/images/marketing/home/home-report-card.jpg",
    href: "/features",
  },
  {
    title: "Online CBT & Computer Lab",
    tag: "Assessments",
    desc: "Timed MCQ quizzes with automatic grading, question navigation & instant student results.",
    image: "/images/marketing/home/home-computer-lab.jpg",
    href: "/features",
  },
  {
    title: "Library & Circulation",
    tag: "Library",
    desc: "Track ISBN catalog, student/staff book issues, due dates & automatic overdue fine rules.",
    image: "/images/marketing/home/home-library.jpg",
    href: "/roles",
  },
  {
    title: "School Bus & Transport",
    tag: "Transport",
    desc: "Manage bus routes, driver contacts, vehicle numbers & student pickup/drop stoppages.",
    image: "/images/marketing/home/home-transport-bus.jpg",
    href: "/features",
  },
];

const SAFETY_CAMPUS_CARDS = [
  {
    title: "Hostel & Bed Management",
    desc: "Allocate blocks, rooms & beds cleanly while wardens approve student outpasses in 1 click.",
    image: "/images/marketing/home/home-hostel.jpg",
    href: "/roles",
  },
  {
    title: "Gatekeeper QR Verification",
    desc: "Verify GP-XXXXXX early-leave QR passes & log campus visitors with Exit/Return timestamps.",
    image: "/images/marketing/home/home-gatekeeper.jpg",
    href: "/roles",
  },
  {
    title: "AES-256 & Daily Backups",
    desc: "Strict school_id tenant isolation, daily encrypted backups & immutable compliance audit logs.",
    image: "/images/marketing/about-security.jpg",
    href: "/about",
  },
];

const FAQS = [
  {
    q: "How fast can our school go live with existing Excel student lists?",
    a: "Within 24 hours. Download our formatted .xlsx template, paste your student, staff, or fee rows (up to 2,000 rows per upload), and upload. Valid rows save instantly while any errors are exported into a Failed Rows Excel report.",
  },
  {
    q: "Do we get our own school branding on the login page?",
    a: "Yes. Your portal (yourschool.campuscore.website) displays your official school logo, custom campus background photo, and primary brand color.",
  },
  {
    q: "Do you provide training for our teachers, clerks, and accountant?",
    a: "Yes. Every plan includes dedicated live onboarding and staff training sessions for your office clerks, fee accountant, and teachers.",
  },
  {
    q: "How safe is our school's student and financial data?",
    a: "Every school operates in a strictly isolated tenant workspace with automated daily backups, AES-256-GCM encryption, and immutable audit logs.",
  },
];

export function LandingPageClient() {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <MarketingShell>
      {/* 1. Hero Section with Animated Ambient Orbs & Glass CTAs */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-red-950 text-white py-14 sm:py-20 lg:py-24">
        {/* Ambient floating glow orbs */}
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-red-600/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -bottom-24 right-0 h-96 w-96 rounded-full bg-rose-500/20 blur-3xl"
          style={{ animationDelay: "2s" }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-semibold text-red-200 shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> Built for Indian CBSE, ICSE &amp; State Board Schools
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Your School&apos;s Own Branded ERP Portal — Fees, Attendance, Exams &amp; Parent Updates in One Place
            </h1>
            <p className="text-sm sm:text-lg text-slate-300 leading-relaxed">
              Launch your custom white-label portal (<span className="font-mono text-red-300">yourschool.campuscore.website</span>) in 24 hours with 1-click Excel data migration and dedicated staff onboarding.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Explore Live Demo <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/book-demo"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Schedule Free Demo
              </Link>
              <a
                href="https://wa.me/917688899205?text=Hi%20CampusCore%20team%2C%20I%20would%20like%20to%20schedule%20a%20free%20school%20ERP%20demo."
                target="_blank"
                rel="noopener noreferrer"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-4 py-3.5 text-sm font-semibold text-emerald-200"
              >
                <MessageCircle className="h-4 w-4 text-emerald-400" /> WhatsApp Inquiry
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 relative animate-fade-slide-up" style={{ animationDelay: "120ms" }}>
            <div className="glass-panel-dark overflow-hidden rounded-3xl shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/hero-campus.jpg"
                alt="Indian school principal using CampusCore ERP tablet dashboard"
                width={800}
                height={480}
                decoding="async"
                fetchPriority="high"
                className="h-64 sm:h-80 w-full object-cover"
              />
              <div className="grid grid-cols-3 divide-x divide-white/10 bg-slate-950/75 backdrop-blur-md p-4 text-center">
                <div>
                  <p className="text-[11px] text-slate-400">Daily Capacity</p>
                  <p className="text-base sm:text-lg font-bold text-emerald-400">
                    <AnimatedStat target={2000} suffix="+ Rows" />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Attendance Avg</p>
                  <p className="text-base sm:text-lg font-bold text-sky-400">
                    <AnimatedStat target={96.4} decimals={1} suffix="%" />
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-400">Setup Time</p>
                  <p className="text-base sm:text-lg font-bold text-amber-300">
                    <AnimatedStat target={24} suffix=" Hours" />
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Visual Campus Modules Gallery with Staggered Scroll Reveals */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
              Complete School Operating System
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
              Every Department Connected in One Visual Platform
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              From morning school buses and classroom attendance to UPI fee receipts and NEP report cards.
            </p>
          </ScrollReveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {CAMPUS_MODULES_GALLERY.map((item, idx) => (
              <ScrollReveal key={item.title} delayMs={(idx % 4) * 80}>
                <Link
                  href={item.href}
                  className="premium-card group h-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs hover:border-red-300 flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-44 w-full overflow-hidden bg-slate-100">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={item.image}
                        alt={item.title}
                        width={600}
                        height={352}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <span className="absolute top-3 left-3 rounded-full bg-slate-950/75 border border-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-md">
                        {item.tag}
                      </span>
                    </div>
                    <div className="p-5">
                      <h3 className="text-sm font-bold text-slate-900 group-hover:text-red-600 transition-colors">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
                    </div>
                  </div>
                  <div className="px-5 pb-4">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-600">
                      Explore module <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Campus Safety, Hostel & Security Visual Strip */}
      <section className="py-16 sm:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600">
                <ShieldCheck className="h-4 w-4" /> Campus Safety &amp; Data Protection
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900">
                Built for Boarding Schools, Gate Security &amp; Bank-Grade Privacy
              </h2>
            </div>
            <Link
              href="/about"
              className="glass-btn-light inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold text-red-600"
            >
              View Security Architecture <ArrowRight className="h-4 w-4" />
            </Link>
          </ScrollReveal>

          <div className="grid gap-6 md:grid-cols-3">
            {SAFETY_CAMPUS_CARDS.map((card, idx) => (
              <ScrollReveal key={card.title} delayMs={idx * 100}>
                <Link
                  href={card.href}
                  className="premium-card group block h-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 hover:border-red-300"
                >
                  <div className="h-52 w-full overflow-hidden bg-slate-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={card.image}
                      alt={card.title}
                      width={600}
                      height={416}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-6 space-y-2">
                    <h3 className="text-base font-bold text-slate-900 group-hover:text-red-600 transition-colors">
                      {card.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{card.desc}</p>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Principal FAQ + Glassmorphic Dark CTA */}
      <section className="py-16 sm:py-20 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 space-y-12">
          <ScrollReveal className="space-y-6">
            <h2 className="text-2xl font-bold text-center text-slate-900">
              Quick Answers for School Principals
            </h2>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-2xl bg-white shadow-xs">
              {FAQS.map((faq, idx) => (
                <div key={idx} className="p-5">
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
          </ScrollReveal>

          <ScrollReveal direction="scale">
            <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 p-8 sm:p-10 text-center text-white space-y-5 shadow-2xl border border-white/10">
              <div className="flex flex-wrap justify-center gap-6 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Database className="h-4 w-4 text-emerald-400" /> Daily Encrypted Backups
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Headphones className="h-4 w-4 text-red-400" /> Dedicated Onboarding
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-sky-400" /> 14-Day Refund Guarantee
                </span>
              </div>
              <h3 className="text-2xl sm:text-3xl font-bold">
                Ready to Launch Your School&apos;s Branded ERP?
              </h3>
              <p className="text-sm text-slate-300 max-w-xl mx-auto">
                Book a free 15-minute live walkthrough for your school or calculate your annual investment in seconds.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  href="/book-demo"
                  className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
                >
                  Book Free Demo <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/pricing"
                  className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
                >
                  Calculate INR Pricing
                </Link>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </MarketingShell>
  );
}
