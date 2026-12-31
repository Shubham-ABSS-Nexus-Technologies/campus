"use client";

import React, { useCallback, useState } from "react";
import { CheckCircle2, LifeBuoy, Search, Send } from "lucide-react";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const FAQS = [
  {
    q: "How do I configure wildcard DNS for school subdomains (*.campuscore.website)?",
    a: "Point an A record for '@' and '*' to your Lightsail/server IP in Cloudflare DNS (Proxied). CampusCore automatically routes <slug>.campuscore.website to each institution.",
  },
  {
    q: "How can I bulk-import students from Excel or CSV?",
    a: "Log in as School Admin, open People & HR → Bulk CSV & Promotion (/admin/students/manage), download the template, and upload your .csv or .xlsx student sheet.",
  },
  {
    q: "How do Fee Structures & Razorpay online payments work?",
    a: "Create class-wise fee structures in /accountant/fees and generate invoices. Parents and students can pay via Razorpay (or demo settlement mode when keys are pending).",
  },
  {
    q: "How do I assign HR Manager, TPO, Warden, or Librarian roles?",
    a: "In /admin/staff, use the 1-Click Operational Role dropdown when adding a staff member, or update existing staff permissions anytime in /admin/settings/roles.",
  },
];

export function SupportClient() {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    schoolOrRole: "",
    subject: "",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [ticketRef, setTicketRef] = useState("");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);

  const filteredFaqs = FAQS.filter(
    (f) =>
      f.q.toLowerCase().includes(query.toLowerCase()) ||
      f.a.toLowerCase().includes(query.toLowerCase())
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "SUPPORT_TICKET", ...form, turnstileToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to submit ticket.");
        setTurnstileReset((n) => n + 1);
      } else {
        setTicketRef(data.ticketRef);
        setForm({ name: "", email: "", phone: "", schoolOrRole: "", subject: "", message: "" });
        setTurnstileToken("");
        setTurnstileReset((n) => n + 1);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="space-y-4">
        <div className="relative">
          <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search onboarding FAQs (DNS, CSV, Fees, Roles)..."
            className="w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>

        <div className="space-y-3">
          {filteredFaqs.map((f) => (
            <div key={f.q} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <h3 className="text-sm font-bold text-slate-900">{f.q}</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.a}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2.5 mb-4">
          <LifeBuoy className="h-5 w-5 text-red-600" />
          <h2 className="text-lg font-bold text-slate-900">Submit Support Ticket / Callback</h2>
        </div>

        {ticketRef ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900 space-y-2">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              Ticket Registered: <span className="font-mono">{ticketRef}</span>
            </div>
            <p className="text-xs text-emerald-800">
              Our CampusCore onboarding &amp; technical support team has received your request and will reach out shortly.
            </p>
            <button
              type="button"
              onClick={() => setTicketRef("")}
              className="mt-2 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
            >
              Submit Another Request
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3">
            {error && (
              <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                {error}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Your Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
              <input required type="email" placeholder="Work Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
              <input required placeholder="Phone / WhatsApp" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
              <input required placeholder="School / College Name" value={form.schoolOrRole} onChange={(e) => setForm({ ...form, schoolOrRole: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
            </div>
            <input required placeholder="Subject (e.g. Subdomain DNS or Fee Setup)" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
            <textarea required rows={4} placeholder="Describe your issue or onboarding question..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
            <TurnstileWidget
              action="support"
              onToken={handleTurnstileToken}
              resetCounter={turnstileReset}
            />
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              {submitting ? "Submitting Ticket..." : "Submit Support Ticket"}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
