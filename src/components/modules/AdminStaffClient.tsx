"use client";

import React, { useState } from "react";
import { UserPlus, Check, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";
import { ROLE_PRESETS_25 } from "@/lib/role-presets";

const STAFF_ROLE_OPTIONS = ROLE_PRESETS_25.filter(
  (r) => r.code !== "SUPER_ADMIN" && r.code !== "STUDENT" && r.code !== "PARENT"
);

interface StaffRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  employeeCode: string;
  designation: string;
  qualification: string;
  basicSalary: number;
  todayStatus: string;
  allocations: string[];
}

export function AdminStaffClient({
  initialStaff,
  classLevels,
  subjects,
  initialLeaves,
}: {
  initialStaff: StaffRow[];
  classLevels: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
  initialLeaves: Array<{ id: string; applicantName: string; fromDate: string; toDate: string; reason: string; status: string }>;
}) {
  const [staff, setStaff] = useState(initialStaff);
  const [leaves, setLeaves] = useState(initialLeaves);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [addingStaff, setAddingStaff] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{ email: string; roleCode: string } | null>(null);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "TEACHER",
    roleCode: "CLASS_TEACHER",
    password: "",
    employeeCode: "",
    designation: "",
    qualification: "",
    basicSalary: "45000",
  });
  const [alloc, setAlloc] = useState({
    staffId: initialStaff[0]?.id ?? "",
    classLevelId: classLevels[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
  });

  async function addStaff(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    if (form.password.trim() && form.password.trim().length < 8) {
      setErrMsg("Password must be at least 8 characters. If left blank, a temporary password will be generated and sent to the user. They must change it at first login.");
      return;
    }
    setAddingStaff(true);
    try {
      const res = await fetch("/api/hr/staff", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
          email: form.email.trim(),
          employeeCode: form.employeeCode.trim().toUpperCase(),
          designation: form.designation.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setCreatedCreds(data.credentials ?? null);
        setMsg("Staff member created & role assigned in 1 click.");
        if (data.staff) {
          setStaff((prev) => [
            ...prev,
            {
              ...data.staff,
              todayStatus: "PRESENT",
              allocations: [],
            },
          ]);
        }
        setForm({
          name: "",
          email: "",
          role: "TEACHER",
          roleCode: "CLASS_TEACHER",
          password: "",
          employeeCode: "",
          designation: "",
          qualification: "",
          basicSalary: "45000",
        });
      } else {
        setErrMsg(typeof data.error === "string" ? data.error : "Failed to add staff.");
      }
    } finally {
      setAddingStaff(false);
    }
  }

  async function markAttendance(staffId: string, status: "PRESENT" | "ABSENT" | "LATE") {
    const today = new Date().toISOString().slice(0, 10);
    const res = await fetch("/api/hr/attendance-payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "STAFF_ATTENDANCE", staffId, date: today, status }),
    });
    if (res.ok) {
      setStaff((prev) => prev.map((s) => (s.id === staffId ? { ...s, todayStatus: status } : s)));
      setMsg(`Marked ${status} for today (used by Substitution Desk & Payroll).`);
    }
  }

  async function toggleActive(s: StaffRow) {
    await fetch("/api/hr/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_ACTIVE", userId: s.userId, isActive: !s.isActive }),
    });
    setStaff((prev) => prev.map((x) => (x.id === s.id ? { ...x, isActive: !x.isActive } : x)));
  }

  async function assignSubject(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    if (!alloc.staffId || !alloc.classLevelId || !alloc.subjectId) {
      setErrMsg("Please select a teacher, active class, and subject.");
      return;
    }
    const res = await fetch("/api/hr/staff", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "ASSIGN_SUBJECT", ...alloc }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setMsg("Subject allocated to teacher.");
      window.location.reload();
    } else {
      setErrMsg(typeof data.error === "string" ? data.error : "Failed to assign subject.");
    }
  }

  async function reviewLeave(id: string, status: "APPROVED" | "REJECTED") {
    await fetch("/api/communication/leaves", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    setLeaves((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-2 text-xs font-medium text-blue-800">
          {msg}
        </div>
      )}

      {errMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-semibold text-red-700">
          {errMsg}
        </div>
      )}

      {createdCreds && (
        <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-bold text-sm">Staff Account Created ({createdCreds.roleCode})</p>
            <p className="mt-1">Email: <span className="font-mono font-semibold">{createdCreds.email}</span> · A temporary password will be generated and sent to the user. They must change it at first login.</p>
          </div>
          <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
            Refresh Directory
          </Button>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><UserPlus className="h-4 w-4 text-blue-600" /> Add Staff &amp; Assign Role (1-Click)</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={addStaff} className="grid gap-2.5 sm:grid-cols-2">
              <Input placeholder="Full Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <Input type="email" placeholder="Email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <Input placeholder="Emp Code (e.g. APX-HR-01)" required value={form.employeeCode} onChange={(e) => setForm({ ...form, employeeCode: e.target.value })} />
              <Select value={form.roleCode} onChange={(e) => setForm({ ...form, roleCode: e.target.value })}>
                {STAFF_ROLE_OPTIONS.map((r) => (
                  <option key={r.code} value={r.code}>{r.displayName}</option>
                ))}
              </Select>
              <Input placeholder="Designation (e.g. HR Manager)" required value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
              <Input type="password" placeholder="Optional password (min 8 chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <Input type="number" placeholder="Monthly Basic (INR)" required value={form.basicSalary} onChange={(e) => setForm({ ...form, basicSalary: e.target.value })} />
              <Button type="submit" disabled={addingStaff} className="sm:col-span-2">
                {addingStaff ? "Creating Staff..." : "Create Staff & Assign Role"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Subject Allocation Matrix</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={assignSubject} className="grid gap-2.5 sm:grid-cols-3">
              <Select value={alloc.staffId} onChange={(e) => setAlloc({ ...alloc, staffId: e.target.value })}>
                {staff.length === 0 ? (
                  <option value="">No staff yet</option>
                ) : (
                  staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)
                )}
              </Select>
              <Select value={alloc.classLevelId} onChange={(e) => setAlloc({ ...alloc, classLevelId: e.target.value })}>
                {classLevels.length === 0 ? (
                  <option value="">No active classes</option>
                ) : (
                  classLevels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)
                )}
              </Select>
              <Select value={alloc.subjectId} onChange={(e) => setAlloc({ ...alloc, subjectId: e.target.value })}>
                {subjects.length === 0 ? (
                  <option value="">No subjects yet</option>
                ) : (
                  subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)
                )}
              </Select>
              <Button
                type="submit"
                disabled={!alloc.staffId || !alloc.classLevelId || !alloc.subjectId}
                className="sm:col-span-3"
              >
                Assign Subject to Teacher
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Staff Directory &amp; Daily Attendance</CardTitle></CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Staff</th>
                  <th className="py-2 pr-4">Designation</th>
                  <th className="py-2 pr-4">Basic Pay</th>
                  <th className="py-2 pr-4">Today&apos;s Attendance</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4">
                      <div className="font-semibold text-slate-900">{s.name}</div>
                      <div className="text-xs text-slate-500">{s.employeeCode} · {s.email}</div>
                    </td>
                    <td className="py-2.5 pr-4 text-xs">
                      <div className="font-medium text-slate-800">{s.designation}</div>
                      <div className="text-slate-400">{s.allocations.slice(0, 2).join(", ")}</div>
                    </td>
                    <td className="py-2.5 pr-4 font-medium">{formatCurrencyINR(s.basicSalary)}</td>
                    <td className="py-2.5 pr-4 space-x-1">
                      {(["PRESENT", "ABSENT", "LATE"] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => markAttendance(s.id, st)}
                          className={`rounded px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                            s.todayStatus === st
                              ? st === "PRESENT"
                                ? "bg-emerald-600 text-white border-emerald-600"
                                : st === "ABSENT"
                                ? "bg-red-600 text-white border-red-600"
                                : "bg-amber-500 text-white border-amber-500"
                              : "bg-white text-slate-600 border-slate-200"
                          }`}
                        >
                          {st[0]}
                        </button>
                      ))}
                    </td>
                    <td className="py-2.5 text-right">
                      <Button size="sm" variant="outline" onClick={() => toggleActive(s)}>
                        {s.isActive ? "Active" : "Inactive"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {leaves.length > 0 && (
        <Card>
          <CardHeader><CardTitle>Staff Leave Queue</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {leaves.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-2.5 text-sm">
                <span><strong>{l.applicantName}</strong> ({l.fromDate} to {l.toDate}) — {l.reason}</span>
                <div className="flex items-center gap-2">
                  <Badge variant={l.status === "APPROVED" ? "success" : "warning"}>{l.status}</Badge>
                  {l.status === "PENDING" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => reviewLeave(l.id, "APPROVED")}><Check className="h-3.5 w-3.5 text-emerald-600" /></Button>
                      <Button size="sm" variant="outline" onClick={() => reviewLeave(l.id, "REJECTED")}><X className="h-3.5 w-3.5 text-red-600" /></Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
