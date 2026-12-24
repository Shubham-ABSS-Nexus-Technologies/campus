"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Sparkles } from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { BrowserFrame } from "./BrowserFrame";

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

export function PricingPageClient() {
  const [annualBilling, setAnnualBilling] = useState(true);
  const [studentCountSlider, setStudentCountSlider] = useState(800);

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

  return (
    <MarketingShell>
      <section className="bg-slate-950 text-white py-14 text-center px-4">
        <div className="mx-auto max-w-3xl space-y-4">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
            <Sparkles className="h-3.5 w-3.5" /> Transparent INR Pricing
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold">
            Simple Per-Student Pricing for Indian Schools
          </h1>
          <p className="text-sm sm:text-base text-slate-300">
            Every plan includes Free Excel Data Migration, Custom School Subdomain, Daily Encrypted Backups, and Dedicated Staff Training.
          </p>
        </div>
      </section>

      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex justify-center">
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

          <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-red-600">
                  Interactive School Calculator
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
                  14-Day Money-Back Guarantee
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
                    <h2 className="text-lg font-bold text-slate-900">{tier.name}</h2>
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

                <Link
                  href="/book-demo"
                  className={`mt-6 block w-full rounded-xl py-2.5 text-center text-sm font-semibold ${
                    tier.highlighted
                      ? "bg-red-600 text-white hover:bg-red-700"
                      : "border border-slate-200 text-slate-800 hover:bg-slate-50"
                  }`}
                >
                  Choose {tier.name}
                </Link>
              </div>
            ))}
          </div>

          {/* Visual Billing & Payment Previews */}
          <div className="pt-8 space-y-6">
            <div className="text-center max-w-2xl mx-auto">
              <h2 className="text-2xl font-bold text-slate-900">
                Built-In SaaS Billing &amp; Parent UPI Fee Checkout
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Transparent seat tracking for School Admins and effortless UPI payments for Parents &amp; Students.
              </p>
            </div>
            <div className="grid gap-6 md:grid-cols-3">
              <div className="space-y-2">
                <BrowserFrame
                  src="/images/marketing/screens/screen-billing.jpg"
                  alt="School Admin SaaS Billing & Seat Usage"
                  urlLabel="sunrise.campuscore.website/admin/billing"
                />
                <p className="text-xs font-semibold text-slate-800 px-1">School Seat &amp; Plan Billing</p>
              </div>
              <div className="space-y-2">
                <BrowserFrame
                  src="/images/marketing/screens/screen-student-fees.jpg"
                  alt="Student Fees & Receipts"
                  urlLabel="sunrise.campuscore.website/student/fees"
                />
                <p className="text-xs font-semibold text-slate-800 px-1">Student Fee Invoices</p>
              </div>
              <div className="space-y-2">
                <BrowserFrame
                  src="/images/marketing/screens/screen-parent-fees.jpg"
                  alt="Parent UPI Fee Payment"
                  urlLabel="sunrise.campuscore.website/parent/fees"
                />
                <p className="text-xs font-semibold text-slate-800 px-1">Parent 1-Click UPI Checkout</p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
