"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import { School, CheckCircle2, ArrowLeft } from "lucide-react";
import { Button, Card, CardContent, Input, Select } from "@/components/ui/primitives";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

export default function BookDemoPage() {
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);
  const [form, setForm] = useState({
    schoolName: "",
    contactName: "",
    designation: "Principal",
    phone: "",
    email: "",
    city: "",
    board: "CBSE",
    studentCount: "500",
    notes: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    const res = await fetch("/api/leads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, turnstileToken }),
    });
    setLoading(false);
    if (res.ok) {
      setSubmitted(true);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Please check all required fields and try again.");
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-blue-600">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CampusCore
          </Link>
          <Link href="/login" className="text-xs font-semibold text-blue-600 hover:underline">
            Existing School? Login
          </Link>
        </div>

        <div className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-600 text-white">
            <School className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Book a Free Personalized Demo</h1>
          <p className="text-sm text-slate-500 mt-1">
            See how CampusCore can digitize your Nursery–Class 12 school in 48 hours.
          </p>
        </div>

        <Card>
          <CardContent className="p-6">
            {submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900">Demo Request Confirmed!</h2>
                <p className="text-sm text-slate-600">
                  Thank you, <strong>{form.contactName}</strong>. Our K-12 Solutions Specialist will call{" "}
                  <strong>{form.phone}</strong> within 2 business hours to schedule a live walkthrough for{" "}
                  <strong>{form.schoolName}</strong>.
                </p>
                <div className="pt-3 flex justify-center gap-3">
                  <Link href="/login">
                    <Button size="sm">Try Interactive Demo Now</Button>
                  </Link>
                  <Link href="/">
                    <Button size="sm" variant="outline">Back to Home</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                    {error}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">School Name</label>
                    <Input required placeholder="e.g. Delhi Heritage Public School" value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Your Name</label>
                    <Input required placeholder="Dr. Rajesh Sharma" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Designation</label>
                    <Select value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })}>
                      <option value="Principal">Principal</option>
                      <option value="Director / Trustee">Director / Trustee</option>
                      <option value="Vice Principal">Vice Principal</option>
                      <option value="Admin / IT Head">Admin / IT Head</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Phone / WhatsApp</label>
                    <Input required placeholder="+91-98XXXXXXXX" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Official Email</label>
                    <Input type="email" required placeholder="principal@school.edu.in" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">City</label>
                    <Input required placeholder="New Delhi" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Board</label>
                    <Select value={form.board} onChange={(e) => setForm({ ...form, board: e.target.value })}>
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="STATE_BOARD">State Board</option>
                      <option value="IB">IB</option>
                    </Select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">Approximate Student Strength</label>
                    <Input type="number" required value={form.studentCount} onChange={(e) => setForm({ ...form, studentCount: e.target.value })} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">Key Requirements (Optional)</label>
                    <Input placeholder="e.g. UPI Fee Collection, NEP 2020 Reports, Transport" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                </div>
                <TurnstileWidget
                  action="book_demo"
                  theme="light"
                  onToken={handleTurnstileToken}
                  resetCounter={turnstileReset}
                />
                <Button type="submit" className="w-full" size="lg" disabled={loading}>
                  {loading ? "Submitting..." : "Schedule Free Demo"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
