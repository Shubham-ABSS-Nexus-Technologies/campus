"use client";

import React, { useCallback, useState } from "react";
import { Briefcase, CheckCircle2, MapPin, Send, X } from "lucide-react";
import { ModalPortal } from "@/components/ui/ScreenModal";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

export interface PublicJobItem {
  id: string;
  title: string;
  org: string;
  location: string;
  type: string;
  summary: string;
}

export function JobsClient({ jobs }: { jobs: PublicJobItem[] }) {
  const [selectedRole, setSelectedRole] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", city: "", message: "" });
  const [submitting, setSubmitting] = useState(false);
  const [refCode, setRefCode] = useState("");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);

  async function submitApplication(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRole) return;
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/support", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CAREER_APPLICATION",
          name: form.name,
          email: form.email,
          phone: form.phone,
          city: form.city || "India",
          schoolOrRole: selectedRole,
          subject: `Application for ${selectedRole}`,
          message: form.message,
          turnstileToken,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Application failed.");
        setTurnstileReset((n) => n + 1);
      } else {
        setRefCode(data.ticketRef);
        setForm({ name: "", email: "", phone: "", city: "", message: "" });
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
    <>
      <div className="grid gap-5 md:grid-cols-2">
        {jobs.length === 0 ? (
          <div className="md:col-span-2 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No open positions posted right now. Check back soon!
          </div>
        ) : (
          jobs.map((job) => (
          <div key={job.id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">{job.type}</span>
                <span className="flex items-center gap-1 text-slate-500"><MapPin className="h-3.5 w-3.5" /> {job.location}</span>
              </div>
              <h2 className="mt-3 text-lg font-bold text-slate-900">{job.title}</h2>
              <p className="text-xs font-medium text-indigo-600 mt-0.5">{job.org}</p>
              <p className="mt-2.5 text-sm text-slate-600">{job.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSelectedRole(job.title);
                setRefCode("");
                setError("");
              }}
              className="mt-5 flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-600 transition-colors cursor-pointer"
            >
              <Briefcase className="h-4 w-4" /> Apply Now
            </button>
          </div>
          ))
        )}
      </div>

      {selectedRole && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Apply: {selectedRole}</h3>
              <button type="button" onClick={() => setSelectedRole(null)} className="rounded p-1 text-slate-500 hover:bg-slate-100 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>

            {refCode ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 space-y-2">
                <div className="flex items-center gap-2 font-bold text-sm">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Application Received ({refCode})
                </div>
                <p>Thank you for applying! Our hiring team will review your profile and contact you.</p>
              </div>
            ) : (
              <form onSubmit={submitApplication} className="space-y-3">
                {error && <p className="text-xs text-red-600">{error}</p>}
                <input required placeholder="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
                <input required type="email" placeholder="Email Address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
                <input required placeholder="Phone Number" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
                <input placeholder="Current City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm" />
                <textarea required rows={3} placeholder="Experience, LinkedIn/Portfolio URL, or short note..." value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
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
                  <Send className="h-4 w-4" /> {submitting ? "Submitting..." : "Submit Application"}
                </button>
              </form>
            )}
          </div>
        </div>
        </ModalPortal>
      )}
    </>
  );
}
