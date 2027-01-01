"use client";

import React, { useCallback, useState } from "react";
import { ArrowRight, CheckCircle2, ExternalLink, Sparkles } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

export default function BookDemoPage() {
  const [demoForm, setDemoForm] = useState({
    contactName: "",
    designation: "Principal / Director",
    schoolName: "",
    email: "",
    city: "",
    board: "CBSE",
    studentCount: "500",
    phone: "",
  });
  const [submittedEmail, setSubmittedEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);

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
          designation: demoForm.designation.trim(),
          schoolName: demoForm.schoolName.trim(),
          email: demoForm.email.trim(),
          city: demoForm.city.trim() || "India",
          board: demoForm.board,
          studentCount: Number(demoForm.studentCount) || 500,
          phone: normalizedPhone,
          turnstileToken,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error || "Unable to submit request. Please try again.");
        setTurnstileReset((n) => n + 1);
      } else {
        setSubmittedEmail(demoForm.email.trim());
        setTurnstileToken("");
        setTurnstileReset((n) => n + 1);
        setSuccess(
          "Thank you! Your demo & trial portal request is confirmed. When our team provisions your school portal, your login link and temporary password will be sent to your email and WhatsApp."
        );
        setDemoForm({
          contactName: "",
          designation: "Principal / Director",
          schoolName: "",
          email: "",
          city: "",
          board: "CBSE",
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
        <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-5 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 border border-red-100">
              <Sparkles className="h-3.5 w-3.5" /> 24-Hour School Launch
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              See Your Own School Portal Live in 15 Minutes
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Our onboarding specialist will give your Principal and Office Team a private, guided walkthrough—and can provision your dedicated school trial portal right after the call.
            </p>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-950 leading-relaxed">
              <strong>Direct School Fee Settlement:</strong> During onboarding, you connect your school&apos;s own Razorpay/payment gateway credentials—all parent UPI/card fee payments settle <strong>directly into your school&apos;s bank account</strong>, never into CampusCore&apos;s account.
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/hero-campus.jpg"
                alt="School principal reviewing CampusCore ERP"
                loading="lazy"
                decoding="async"
                className="h-56 w-full object-cover"
              />
            </div>
          </div>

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
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3">
                <CheckCircle2 className="h-9 w-9 text-emerald-600 mx-auto" />
                <p className="text-sm font-semibold text-emerald-900">{success}</p>
                {submittedEmail && (
                  <p className="text-xs text-emerald-800">
                    Registered Email: <strong>{submittedEmail}</strong>
                  </p>
                )}
                <div className="pt-2">
                  <a
                    href="https://demo.campuscore.website"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Try Instant Live Sandbox Now <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Your Role *</label>
                  <select
                    value={demoForm.designation}
                    onChange={(e) => setDemoForm({ ...demoForm, designation: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  >
                    <option value="Principal / Director">Principal / Director</option>
                    <option value="Chairman / Trustee">Chairman / Trustee</option>
                    <option value="School Administrator">School Administrator</option>
                    <option value="IT Coordinator">IT Coordinator</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">School / College Name *</label>
                  <input
                    required
                    value={demoForm.schoolName}
                    onChange={(e) => setDemoForm({ ...demoForm, schoolName: e.target.value })}
                    placeholder="e.g. Sunrise Public School"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Official Email (For Portal Login) *</label>
                  <input
                    type="email"
                    required
                    value={demoForm.email}
                    onChange={(e) => setDemoForm({ ...demoForm, email: e.target.value })}
                    placeholder="e.g. principal@sunrise.edu"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">10-Digit Mobile / WhatsApp *</label>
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
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Board / Type *</label>
                    <select
                      value={demoForm.board}
                      onChange={(e) => setDemoForm({ ...demoForm, board: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                    >
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="STATE_BOARD">State Board</option>
                      <option value="IB">IB</option>
                      <option value="CAMBRIDGE">Cambridge</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Students *</label>
                    <input
                      type="number"
                      min={10}
                      required
                      value={demoForm.studentCount}
                      onChange={(e) => setDemoForm({ ...demoForm, studentCount: e.target.value })}
                      placeholder="500"
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="sm:col-span-2">
                  <TurnstileWidget
                    action="demo-lead"
                    onToken={handleTurnstileToken}
                    resetCounter={turnstileReset}
                  />
                </div>

                {error && (
                  <p className="sm:col-span-2 text-xs font-medium text-red-600">{error}</p>
                )}

                <div className="sm:col-span-2 pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="glass-btn-primary w-full inline-flex items-center justify-center gap-2 rounded-xl px-8 py-3.5 text-sm font-semibold text-white disabled:opacity-60 cursor-pointer"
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
