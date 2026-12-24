"use client";

import React, { useState } from "react";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { BrowserFrame } from "@/components/marketing/BrowserFrame";

export default function BookDemoPage() {
  const [demoForm, setDemoForm] = useState({
    contactName: "",
    schoolName: "",
    city: "",
    studentCount: "500",
    phone: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const normalizedPhone = demoForm.phone
      .replace(/[\s\-+]/g, "")
      .replace(/^91(?=\d{10}$)/, "");
    if (!/^\d{10}$/.test(normalizedPhone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    setSubmitting(true);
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
        setError(json.error || "Unable to submit request. Please try again.");
      } else {
        setSuccess(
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
      setError("Network error while submitting demo request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <MarketingShell>
      <section className="py-14 sm:py-16 bg-slate-50">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-10 lg:grid-cols-12 items-start">
          {/* Left Visual Previews */}
          <div className="lg:col-span-5 space-y-5">
            <div className="space-y-3">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 border border-red-100">
                <Sparkles className="h-3.5 w-3.5" /> 24-Hour School Launch
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                See Your Own School Portal Live in 15 Minutes
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                We&apos;ll walk you through your custom branded login, Excel bulk student import, Fee Daybook, and Parent App.
              </p>
            </div>

            <BrowserFrame
              src="/images/marketing/screens/screen-demo-portal.jpg"
              alt="CampusCore Live Sandbox Portal"
              urlLabel="demo.campuscore.website"
            />
            <BrowserFrame
              src="/images/marketing/screens/screen-login.jpg"
              alt="Custom Branded School Login"
              urlLabel="yourschool.campuscore.website/login"
            />
          </div>

          {/* Right Lead Capture Form */}
          <div className="lg:col-span-7 rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm">
            <div className="mb-7">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                Schedule Your Free Personalized Demo
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Includes free Excel data migration &amp; dedicated staff onboarding.
              </p>
            </div>

            {success ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-2">
                <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-emerald-900">{success}</p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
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

                {error && (
                  <p className="sm:col-span-2 text-xs font-medium text-red-600">{error}</p>
                )}

                <div className="sm:col-span-2 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-red-600 px-8 py-3.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60 cursor-pointer shadow-sm"
                  >
                    {submitting ? "Submitting..." : "Book Free Demo"}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
