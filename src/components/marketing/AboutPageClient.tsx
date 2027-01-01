"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Database,
  FileCheck,
  Headphones,
  Lock,
  Mail,
  MessageCircle,
  Server,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { AnimatedStat, ScrollReveal } from "./MotionPrimitives";

const SECURITY_PILLARS = [
  {
    key: "Tenant Isolation",
    title: "Strict Multi-Tenant School Isolation",
    desc: "Every school runs on its own dedicated subdomain and isolated data scope. One institution's student, parent, or financial records can never bleed into another.",
    icon: Server,
    points: [
      "Every database query is strictly scoped by school_id at the ORM & middleware layers",
      "Host-locked HttpOnly session cookies prevent cross-subdomain token reuse",
      "Reserved SaaS zones keep platform administration completely separate from school portals",
      "Works seamlessly with custom school domains (erp.yourschool.in)",
    ],
  },
  {
    key: "Encryption & DPDP",
    title: "AES-256-GCM Encryption & India DPDP Readiness",
    desc: "Sensitive personal and payroll information is encrypted at rest and protected in transit with modern TLS and signed session tokens.",
    icon: Lock,
    points: [
      "AES-256-GCM field encryption for Aadhaar, PAN, and staff salary structures",
      "Salted password hashing + optional Email OTP 2-Factor Authentication",
      "Role-Based Access Control ensures teachers cannot view fee ledgers or payroll",
      "Built for India's Digital Personal Data Protection (DPDP) Act compliance",
    ],
  },
  {
    key: "Audit Governance",
    title: "Immutable Compliance & Audit Logs",
    desc: "Principals and Trust Directors get complete accountability over every sensitive financial or academic edit made across the campus.",
    icon: FileCheck,
    points: [
      "Tracks fee receipt creation, concessions/discounts, and manual waivers",
      "Records exam marks updates, student promotions, and certificate issuances",
      "Logs hostel gate pass approvals and gatekeeper exit/return timestamps",
      "Tamper-proof history showing exact user, action, and timestamp",
    ],
  },
  {
    key: "Backups & Ownership",
    title: "Automated Daily Backups & 100% Data Ownership",
    desc: "Your school owns 100% of its data—always. Export clean Excel/CSV records anytime with zero vendor lock-in.",
    icon: Database,
    points: [
      "Automated daily PostgreSQL database backups in encrypted storage",
      "On-demand full campus data export from School Admin Settings",
      "Downloadable Accountant Daybook, Fee Ledgers & Student Rosters anytime",
      "Guaranteed 14-day refund window & full data export on offboarding",
    ],
  },
];

const ONBOARDING_STEPS = [
  {
    step: "Hour 0 – 2",
    title: "White-Label Portal Provisioning",
    desc: "We activate yourschool.campuscore.website with your official school logo, campus login background photo, and brand colors.",
  },
  {
    step: "Hour 2 – 8",
    title: "1-Click Excel Data Migration",
    desc: "Import students, staff, classes, fee structures, library books, and transport routes in bulk—complete with instant error verification.",
  },
  {
    step: "Hour 8 – 18",
    title: "Dedicated Staff & Clerk Training",
    desc: "Live guided walkthrough for your Principal, Accountant, Clerks, and Teachers so every team feels confident from Day 1.",
  },
  {
    step: "Hour 18 – 24",
    title: "Full Campus Go-Live",
    desc: "Parents and students receive portal access, digital ID cards activate, and online UPI fee payments settle directly into your school's own payment gateway / bank account (not CampusCore).",
  },
];

export function AboutPageClient() {
  const [activePillar, setActivePillar] = useState(SECURITY_PILLARS[0]);
  const ActiveIcon = activePillar.icon;

  return (
    <MarketingShell>
      {/* 1. Hero Section */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-red-950 text-white py-16 sm:py-20">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 right-10 h-80 w-80 rounded-full bg-red-600/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -bottom-24 -left-12 h-72 w-72 rounded-full bg-rose-500/15 blur-3xl"
          style={{ animationDelay: "2s" }}
        />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-5 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-semibold text-red-200">
              <ShieldCheck className="h-3.5 w-3.5 text-red-400" /> CampusCore Enterprise Trust &amp; Security
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Building India&apos;s Most Dependable School &amp; College Operating System
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              CampusCore was engineered with one goal: giving Indian CBSE, ICSE, State Board schools, and colleges a fast, white-label, bank-grade ERP that office staff actually love using.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/book-demo"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Schedule a Principal Demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/features"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Explore Features
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 grid gap-3 sm:grid-cols-2 animate-fade-slide-up" style={{ animationDelay: "120ms" }}>
            <div className="sm:col-span-2 overflow-hidden rounded-3xl border border-white/15 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/about-campus.jpg"
                alt="Modern Indian K-12 school and college campus courtyard"
                decoding="async"
                className="h-56 sm:h-64 w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/about-security.jpg"
                alt="Encrypted cloud data security shield"
                loading="lazy"
                decoding="async"
                className="h-36 w-full object-cover"
              />
            </div>
            <div className="overflow-hidden rounded-2xl border border-white/15 shadow-lg">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/about-trust.jpg"
                alt="School director partnership meeting"
                loading="lazy"
                decoding="async"
                className="h-36 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Animated Reliability Metrics Strip */}
      <section className="border-b border-slate-200 bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid grid-cols-2 gap-6 lg:grid-cols-4 text-center">
          <ScrollReveal delayMs={0}>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-red-600">
                <AnimatedStat target={24} suffix=" Hours" />
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-600">Typical Campus Launch</p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={80}>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                <AnimatedStat target={99.9} decimals={1} suffix="%" />
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-600">Cloud Uptime Reliability</p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={160}>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600">
                AES-<AnimatedStat target={256} />
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-600">Bank-Grade PII Encryption</p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={240}>
            <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-5">
              <p className="text-2xl sm:text-3xl font-extrabold text-indigo-600">
                <AnimatedStat target={7} suffix=" Portals" />
              </p>
              <p className="mt-1 text-xs font-semibold text-slate-600">Dedicated Role Workspaces</p>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 3. Our Team & Story Section */}
      <section className="py-16 sm:py-20 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <ScrollReveal direction="left" className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/about-team.jpg"
                alt="CampusCore engineering and onboarding team"
                loading="lazy"
                decoding="async"
                className="h-72 sm:h-96 w-full object-cover"
              />
            </div>
          </ScrollReveal>

          <ScrollReveal direction="right" className="lg:col-span-6 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
              <Sparkles className="h-3.5 w-3.5" /> Who We Are
            </span>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 leading-snug">
              Built in India by CampusCore — With Clerks, Principals &amp; Parents in Mind
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Too many Indian schools struggle with clunky desktop software from the 2000s or juggle five disconnected tools for attendance, Excel fee registers, WhatsApp circulars, and PDF report cards.
            </p>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              We built CampusCore so every school—whether 200 students or 3,000+ across multiple campuses—gets fast cloud infrastructure, white-label branding, zero-hassle Excel migration, and human onboarding support you can reach directly on phone or WhatsApp.
            </p>
            <div className="grid gap-3 sm:grid-cols-2 pt-2 text-xs sm:text-sm font-medium text-slate-700">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Made for CBSE, ICSE &amp; NEP 2020</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Transparent Per-Student INR Pricing</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Zero Third-Party Branding</span>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Direct Engineer &amp; Onboarding Help</span>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 4. Interactive Security & Governance Architecture */}
      <section className="py-16 sm:py-20 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal className="text-center max-w-2xl mx-auto">
            <span className="inline-block rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
              Enterprise Security Architecture
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
              How We Protect Your School&apos;s Student &amp; Financial Data
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Inspect every security layer protecting your institution inside CampusCore.
            </p>
          </ScrollReveal>

          <div className="flex flex-wrap justify-center gap-2">
            {SECURITY_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              const isActive = activePillar.key === pillar.key;
              return (
                <button
                  key={pillar.key}
                  type="button"
                  onClick={() => setActivePillar(pillar)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "glass-btn-primary text-white"
                      : "glass-btn-light text-slate-700"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {pillar.key}
                </button>
              );
            })}
          </div>

          <div
            key={activePillar.key}
            className="animate-fade-slide-up mx-auto max-w-5xl rounded-3xl border border-slate-200 bg-slate-50 p-6 sm:p-10 shadow-xs grid gap-8 lg:grid-cols-12 items-center"
          >
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-600 text-white shadow-sm">
                  <ActiveIcon className="h-5 w-5" />
                </div>
                <h3 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {activePillar.title}
                </h3>
              </div>
              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                {activePillar.desc}
              </p>
              <ul className="space-y-2.5 pt-1">
                {activePillar.points.map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/about-security.jpg"
                alt={activePillar.title}
                loading="lazy"
                decoding="async"
                className="h-64 w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. 24-Hour Dedicated Onboarding Timeline */}
      <section className="py-16 sm:py-20 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-12">
          <div className="grid gap-10 lg:grid-cols-12 items-center">
            <ScrollReveal className="lg:col-span-5 space-y-4">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
                <Clock className="h-3.5 w-3.5" /> 24-Hour White-Glove Setup
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                From Your First Call to Full Campus Launch in 24 Hours
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Our implementation specialists work directly with your school team so transitioning from paper or legacy software feels effortless.
              </p>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/marketing/about-trust.jpg"
                  alt="School onboarding handshake"
                  loading="lazy"
                  decoding="async"
                  className="h-56 w-full object-cover"
                />
              </div>
            </ScrollReveal>

            <div className="lg:col-span-7 grid gap-4 sm:grid-cols-2">
              {ONBOARDING_STEPS.map((st, idx) => (
                <ScrollReveal key={st.step} delayMs={idx * 80}>
                  <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
                    <span className="inline-block rounded-full bg-slate-900 px-3 py-1 text-[11px] font-bold text-white">
                      {st.step}
                    </span>
                    <h3 className="text-base font-bold text-slate-900">{st.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{st.desc}</p>
                  </div>
                </ScrollReveal>
              ))}
            </div>
          </div>

          {/* 6. Legal Trust & Direct Contact CTA */}
          <ScrollReveal direction="scale">
            <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 p-8 sm:p-10 text-white shadow-2xl border border-white/10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Headphones className="h-4 w-4 text-red-400" /> Direct Support Team
                  </span>
                  <a
                    href="mailto:support@campuscore.website"
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    <Mail className="h-4 w-4 text-emerald-400" /> support@campuscore.website
                  </a>
                  <a
                    href="mailto:contact@campuscore.website"
                    className="inline-flex items-center gap-1.5 hover:text-white"
                  >
                    <Mail className="h-4 w-4 text-sky-400" /> contact@campuscore.website
                  </a>
                </div>
                <h2 className="text-2xl font-bold">
                  Have Questions About Data Privacy, Migration, or Custom Plans?
                </h2>
                <p className="text-xs sm:text-sm text-slate-300">
                  Read our{" "}
                  <Link href="/privacy" className="underline hover:text-white">Privacy Policy</Link>,{" "}
                  <Link href="/terms" className="underline hover:text-white">Terms of Service</Link>, and{" "}
                  <Link href="/refund-policy" className="underline hover:text-white">Refund Policy</Link> — or talk directly with our founders &amp; onboarding team.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  href="/book-demo"
                  className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
                >
                  Book Free Demo <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="https://wa.me/917688899205?text=Hi%20CampusCore%20team%2C%20I%20would%20like%20to%20discuss%20CampusCore%20for%20our%20school."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="glass-btn inline-flex items-center gap-2 rounded-xl px-5 py-3.5 text-sm font-semibold text-emerald-200"
                >
                  <MessageCircle className="h-4 w-4 text-emerald-400" /> WhatsApp Us
                </a>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </MarketingShell>
  );
}
