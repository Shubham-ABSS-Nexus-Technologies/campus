"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { CheckCircle2, ShieldAlert, Trash2, Loader2, ArrowRight, FileCheck } from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const TOC: LegalTocItem[] = [
  { id: "how-it-works", label: "1. Verification & Erasure Process" },
  { id: "scope-table", label: "2. What Is Deleted vs. Statutorily Retained" },
  { id: "timelines", label: "3. Turnaround Time & Confirmation" },
  { id: "request-form", label: "4. Submit Verified Deletion Request" },
];

const DELETION_MATRIX = [
  {
    item: "Portal Login Credentials & Session Tokens",
    action: "Permanently Deactivated & Revoked",
    timeline: "Immediate upon school verification",
  },
  {
    item: "Profile Photo, Optional Bio & Notification Tokens",
    action: "Permanently Deleted from Storage & DB",
    timeline: "Within 7 business days",
  },
  {
    item: "Direct Messages, Homework Drafts & Support Notes",
    action: "Anonymized or Deleted per School Policy",
    timeline: "Within 7–15 business days",
  },
  {
    item: "Fee Receipts, Tax Ledgers & Issued TCs / Certificates",
    action: "Retained in Institutional Audit Archive",
    timeline: "Per Indian Tax & Education Board Law (8+ yrs)",
  },
];

export function DeleteAccountClient() {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);
  const [form, setForm] = useState({
    schoolName: "",
    fullName: "",
    email: "",
    phone: "",
    role: "Parent / Student",
    reason: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "SUPPORT_TICKET",
          name: form.fullName,
          email: form.email,
          phone: form.phone,
          schoolOrRole: `${form.schoolName} (${form.role})`,
          city: "India",
          subject: `[ACCOUNT DELETION] ${form.schoolName}`,
          message: `Account & Data Deletion Request | Role: ${form.role} | School: ${form.schoolName} | Reason: ${form.reason || "User requested account deletion"}`,
          turnstileToken,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data?.error || "Could not submit deletion request. Please check your details.");
        setTurnstileReset((n) => n + 1);
      } else {
        setTicketRef(data.ticketRef || "DEL-RECORDED");
        setTurnstileToken("");
      }
    } catch {
      setError("NETWORK_ERROR");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <LegalDocumentLayout
      badge="DPDP Data Rights Center"
      title="Account & Data Deletion Request"
      subtitle="Exercise your right to account erasure or profile correction under India's DPDP Act, 2023 across CampusCore web portals and companion mobile access."
      effectiveDate="December 2026 (Version 2.1)"
      toc={TOC}
      nextDoc={{
        href: "/privacy",
        label: "Privacy Policy",
        desc: "Review how multi-tenant school isolation, AES-256 encryption, and DPDP compliance protect your data.",
      }}
    >
      {/* 1 */}
      <section id="how-it-works" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
          1. Verification &amp; School-Authorized Erasure Process
        </h2>
        <p>
          Because student, academic, and fee records are managed by your subscribing School or College as the <strong>Data Fiduciary</strong> under India&apos;s DPDP Act, 2023, CampusCore cannot unilaterally erase an active student or staff record without confirming identity and authorization with your School Administrator / Principal.
        </p>
        <ol className="list-decimal pl-5 space-y-1.5">
          <li>Submit the verified request form below using your registered email and school name/subdomain.</li>
          <li>Our Compliance Desk logs a trackable ticket and coordinates confirmation with your institution&apos;s registered School Admin.</li>
          <li>Once approved by the institution, active login access is revoked immediately and personal profile files are purged within 7 business days.</li>
        </ol>
      </section>

      {/* 2 */}
      <section id="scope-table" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileCheck className="h-5 w-5 text-red-600 shrink-0" />
          2. What Is Deleted vs. Statutorily Retained
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[540px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="py-3 px-4 font-semibold">Data Category</th>
                <th className="py-3 px-4 font-semibold">Action Taken</th>
                <th className="py-3 px-4 font-semibold">Timeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {DELETION_MATRIX.map((row) => (
                <tr key={row.item}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{row.item}</td>
                  <td className="py-3 px-4 text-slate-700">{row.action}</td>
                  <td className="py-3 px-4 text-slate-600">{row.timeline}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3 */}
      <section id="timelines" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          3. Turnaround Time &amp; Direct Support Option
        </h2>
        <p>
          Standard verification and deletion completes within <strong>7 business days</strong> of institutional approval. You may also contact your school office directly or send a written request from your registered email to{" "}
          <a href="mailto:support@campuscore.website" className="text-red-600 hover:underline font-semibold">
            support@campuscore.website
          </a>.
        </p>
      </section>

      {/* 4 */}
      <section id="request-form" className="scroll-mt-24 space-y-4 border-t border-slate-100 pt-6">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <Trash2 className="h-4.5 w-4.5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">4. Submit Verified Deletion Request</h2>
            <p className="text-xs text-slate-500">
              Logged directly to our Compliance Desk with an instant reference number &amp; email confirmation.
            </p>
          </div>
        </div>

        {ticketRef ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 sm:p-8 text-center space-y-3">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
            <h3 className="text-lg font-bold text-slate-900">Deletion Request Logged</h3>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Reference ID: {ticketRef}
            </p>
            <p className="text-sm text-slate-700 max-w-lg mx-auto">
              Thank you, <strong>{form.fullName}</strong>. Your deletion request for{" "}
              <strong>{form.email}</strong> ({form.schoolName}) has been recorded and sent to our Compliance Desk for verification with your school administrator.
            </p>
            <div className="pt-2">
              <Link
                href="/"
                className="glass-btn-light inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-xs font-semibold text-slate-800"
              >
                Return to CampusCore Home <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-5 sm:p-6">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
                {error === "NETWORK_ERROR" ? (
                  <>
                    Network error while submitting request. Please email{" "}
                    <a href="mailto:support@campuscore.website" className="underline font-semibold">
                      support@campuscore.website
                    </a>
                    .
                  </>
                ) : (
                  error
                )}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  School Name / Subdomain *
                </label>
                <input
                  required
                  placeholder="e.g. Sunrise Public School"
                  value={form.schoolName}
                  onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  placeholder="Your full name"
                  value={form.fullName}
                  onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Registered Email *
                </label>
                <input
                  type="email"
                  required
                  placeholder="you@school.com"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  required
                  placeholder="10-digit mobile number"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Account Role *
                </label>
                <select
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                >
                  <option value="Parent / Student">Parent / Student</option>
                  <option value="Teacher / Staff">Teacher / Staff</option>
                  <option value="School Administrator">School Administrator</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason (Optional)
                </label>
                <input
                  placeholder="e.g. Student transferred / Close portal login"
                  value={form.reason}
                  onChange={(e) => setForm({ ...form, reason: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-red-500 focus:outline-none"
                />
              </div>
            </div>

            <TurnstileWidget
              action="support"
              onToken={handleTurnstileToken}
              resetCounter={turnstileReset}
            />

            <button
              type="submit"
              disabled={submitting}
              className="glass-btn-primary w-full rounded-xl py-3 text-sm font-semibold text-white inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Submitting Request...
                </>
              ) : (
                "Submit Account & Data Deletion Request"
              )}
            </button>
          </form>
        )}
      </section>
    </LegalDocumentLayout>
  );
}
