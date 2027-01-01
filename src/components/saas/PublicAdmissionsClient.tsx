"use client";

import React, { useCallback, useState } from "react";
import { CheckCircle2, Send } from "lucide-react";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

export function PublicAdmissionsClient({
  schoolName,
  schoolSlug,
  classes,
}: {
  schoolName: string;
  schoolSlug: string;
  classes: Array<{ id: string; name: string }>;
}) {
  const [form, setForm] = useState({
    studentName: "",
    parentName: "",
    parentPhone: "",
    parentEmail: "",
    applyingForClassId: classes[0]?.id ?? "",
    previousSchool: "",
    notes: "",
  });
  const [loading, setLoading] = useState(false);
  const [enquiryId, setEnquiryId] = useState("");
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/public/admissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ schoolSlug, ...form, turnstileToken }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to submit enquiry.");
      } else {
        setEnquiryId(data.enquiryId);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setTurnstileReset((n) => n + 1);
      setLoading(false);
    }
  }

  if (enquiryId) {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900 space-y-2">
        <div className="flex items-center gap-2 font-bold text-base">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          Admission Enquiry Submitted!
        </div>
        <p className="text-sm">
          Thank you for applying to <strong>{schoolName}</strong>. Reference ID:{" "}
          <span className="font-mono font-semibold">{enquiryId}</span>
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
      {error && <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">{error}</div>}
      <div className="grid gap-3 sm:grid-cols-2">
        <input required placeholder="Applicant / Student Name" value={form.studentName} onChange={(e) => setForm({ ...form, studentName: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
        <input required placeholder="Parent / Guardian Name" value={form.parentName} onChange={(e) => setForm({ ...form, parentName: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
        <input required placeholder="Parent Phone / WhatsApp" value={form.parentPhone} onChange={(e) => setForm({ ...form, parentPhone: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
        <input type="email" placeholder="Parent Email (optional)" value={form.parentEmail} onChange={(e) => setForm({ ...form, parentEmail: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
        <select value={form.applyingForClassId} onChange={(e) => setForm({ ...form, applyingForClassId: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm bg-white">
          {classes.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
        <input placeholder="Previous School / College (optional)" value={form.previousSchool} onChange={(e) => setForm({ ...form, previousSchool: e.target.value })} className="h-10 rounded-lg border border-slate-200 px-3 text-sm" />
      </div>
      <textarea rows={3} placeholder="Additional notes or questions..." value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full rounded-lg border border-slate-200 p-3 text-sm" />
      <TurnstileWidget
        action="admissions"
        onToken={handleTurnstileToken}
        resetCounter={turnstileReset}
      />
      <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-600 py-2.5 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer">
        <Send className="h-4 w-4" /> {loading ? "Submitting..." : "Submit Admission Enquiry"}
      </button>
    </form>
  );
}
