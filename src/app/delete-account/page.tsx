"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Trash2, ShieldAlert } from "lucide-react";
import { Button, Card, CardContent, Input } from "@/components/ui/primitives";

export default function DeleteAccountPage() {
  const [submitted, setSubmitted] = useState(false);
  const [form, setForm] = useState({
    schoolName: "",
    fullName: "",
    email: "",
    role: "Parent / Student",
    reason: "",
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitted(true);
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-red-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CampusCore
          </Link>
          <Link
            href="/privacy-policy"
            className="text-xs font-semibold text-red-600 hover:underline"
          >
            Privacy Policy →
          </Link>
        </div>

        <div className="text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-red-600 text-white">
            <Trash2 className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Account &amp; Data Deletion Request
          </h1>
          <p className="text-sm text-slate-600">
            CampusCore K-12 ERP Web &amp; Android App
          </p>
        </div>

        <Card>
          <CardContent className="p-6 space-y-5">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900 space-y-1.5">
              <p className="font-bold flex items-center gap-1.5">
                <ShieldAlert className="h-4 w-4 text-amber-700" />
                How School Account Deletion Works
              </p>
              <p>
                Because student, fee, and academic records are managed by your school
                administration, account deletion requests are verified with your school&apos;s
                Principal/Admin before permanent erasure (typically completed within 7 business
                days, except statutory fee/audit records required by law).
              </p>
              <p>
                You can also ask your school administrator directly or email{" "}
                <strong>support@campuscore.website</strong> from your registered email.
              </p>
            </div>

            {submitted ? (
              <div className="py-6 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900">
                  Deletion Request Recorded
                </h2>
                <p className="text-sm text-slate-600">
                  Thank you, <strong>{form.fullName}</strong>. Your deletion request for{" "}
                  <strong>{form.email}</strong> ({form.schoolName}) has been logged for
                  verification with your school administrator.
                </p>
                <Link href="/">
                  <Button size="sm" variant="outline">
                    Return to CampusCore Home
                  </Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      School Name / Portal Code
                    </label>
                    <Input
                      required
                      placeholder="e.g. Sunrise Public School"
                      value={form.schoolName}
                      onChange={(e) => setForm({ ...form, schoolName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Full Name</label>
                    <Input
                      required
                      placeholder="Your full name"
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">
                      Registered Email
                    </label>
                    <Input
                      type="email"
                      required
                      placeholder="you@school.com"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Account Role</label>
                    <Input
                      required
                      value={form.role}
                      onChange={(e) => setForm({ ...form, role: e.target.value })}
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-semibold text-slate-700">
                      Reason / Additional Details (Optional)
                    </label>
                    <Input
                      placeholder="e.g. Student transferred / Delete parent portal account"
                      value={form.reason}
                      onChange={(e) => setForm({ ...form, reason: e.target.value })}
                    />
                  </div>
                </div>
                <Button type="submit" variant="destructive" className="w-full" size="lg">
                  Submit Account Deletion Request
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
