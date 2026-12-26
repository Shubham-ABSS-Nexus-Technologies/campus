"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button, Card, CardContent, Input, Select } from "@/components/ui/primitives";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

interface ClassOpt {
  id: string;
  name: string;
}

export default function PublicEnquiryPage() {
  const [classes, setClasses] = useState<ClassOpt[]>([]);
  const [schoolName, setSchoolName] = useState("CampusCore Partner School");
  const [schoolLogo, setSchoolLogo] = useState<string | null>(null);
  const [tagline, setTagline] = useState("");
  const [admissionsOpen, setAdmissionsOpen] = useState(true);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);
  const [form, setForm] = useState({
    applyingForClassId: "",
    studentName: "",
    dob: "",
    gender: "MALE",
    parentName: "",
    parentPhone: "",
    parentEmail: "",
    previousSchool: "",
    address: "",
  });

  useEffect(() => {
    fetch("/api/admissions/enquiry?public=1")
      .then((r) => r.json())
      .then((d) => {
        if (d.school) {
          setSchoolName(d.school.name);
          setSchoolLogo(d.school.logoUrl ?? null);
          setTagline(d.school.tagline ?? "");
          setAdmissionsOpen(d.school.admissionsOpen ?? true);
          setClasses(d.school.classLevels ?? []);
          if (d.school.classLevels?.[0]) {
            setForm((f) => ({ ...f, applyingForClassId: d.school.classLevels[0].id }));
          }
        }
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const res = await fetch("/api/admissions/enquiry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, turnstileToken }),
    });
    if (res.ok) {
      setSubmitted(true);
    } else {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Submission failed. Please try again.");
      setTurnstileReset((n) => n + 1);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-1.5 shadow-sm">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={schoolLogo || "/images/campuscore-logo.svg"}
              alt={schoolName}
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">{schoolName}</h1>
          {tagline && <p className="text-xs font-medium text-red-700 mt-0.5">{tagline}</p>}
          <p className="text-sm text-slate-500 mt-1">Online Admission Enquiry (Nursery – Class 12)</p>
          {admissionsOpen ? (
            <span className="mt-2 inline-block rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-semibold text-emerald-800">
              Admissions Open 2026–27
            </span>
          ) : (
            <span className="mt-2 inline-block rounded-full bg-amber-100 px-3 py-0.5 text-[11px] font-semibold text-amber-800">
              Admissions Currently Closed
            </span>
          )}
        </div>

        <Card>
          <CardContent className="p-6">
            {!admissionsOpen ? (
              <div className="py-8 text-center space-y-2">
                <h2 className="text-lg font-bold text-slate-900">Admissions Currently Closed</h2>
                <p className="text-sm text-slate-600">
                  Online admission enquiries for {schoolName} are paused right now. Please contact the school office for upcoming dates.
                </p>
                <Link href="/login" className="inline-block text-sm font-semibold text-red-600 hover:underline pt-2">
                  Back to Portal Login
                </Link>
              </div>
            ) : submitted ? (
              <div className="py-8 text-center space-y-3">
                <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
                <h2 className="text-lg font-bold text-slate-900">Enquiry Submitted!</h2>
                <p className="text-sm text-slate-600">
                  Our admissions counselor will review your application and contact you shortly.
                </p>
                <Link href="/login" className="inline-block text-sm font-semibold text-red-600 hover:underline">
                  Back to Portal Login
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                    {error}
                  </div>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Student Name</label>
                    <Input
                      required
                      value={form.studentName}
                      onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Applying For Class</label>
                    <Select
                      value={form.applyingForClassId}
                      onChange={(e) => setForm({ ...form, applyingForClassId: e.target.value })}
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Date of Birth</label>
                    <Input
                      type="date"
                      required
                      value={form.dob}
                      onChange={(e) => setForm({ ...form, dob: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Gender</label>
                    <Select
                      value={form.gender}
                      onChange={(e) => setForm({ ...form, gender: e.target.value })}
                    >
                      <option value="MALE">Male</option>
                      <option value="FEMALE">Female</option>
                      <option value="OTHER">Other</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Parent Name</label>
                    <Input
                      required
                      value={form.parentName}
                      onChange={(e) => setForm({ ...form, parentName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-700">Parent Phone</label>
                    <Input
                      required
                      value={form.parentPhone}
                      onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Parent Email</label>
                  <Input
                    type="email"
                    value={form.parentEmail}
                    onChange={(e) => setForm({ ...form, parentEmail: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">Previous School</label>
                  <Input
                    value={form.previousSchool}
                    onChange={(e) => setForm({ ...form, previousSchool: e.target.value })}
                  />
                </div>
                <TurnstileWidget
                  action="admission_enquiry"
                  theme="light"
                  onToken={handleTurnstileToken}
                  resetCounter={turnstileReset}
                />
                <Button type="submit" className="w-full" size="lg">
                  Submit Admission Enquiry
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
