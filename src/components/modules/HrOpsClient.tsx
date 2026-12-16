"use client";

import React, { useState } from "react";
import { Briefcase, CalendarCheck2, Check, IndianRupee, Printer, Users, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

interface StaffRow {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  designation: string;
  department: string;
  isActive: boolean;
  todayStatus: string;
}

interface LeaveRow {
  id: string;
  applicantName: string;
  role: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
}

interface PayrollRow {
  id: string;
  staffName: string;
  month: string;
  netPay: number;
  unpaidLeaveDays: number;
  status: string;
}

export function HrOpsClient({
  staff,
  leaves: initialLeaves,
  payrolls: initialPayrolls,
}: {
  staff: StaffRow[];
  leaves: LeaveRow[];
  payrolls: PayrollRow[];
}) {
  const [tab, setTab] = useState<"attendance" | "leaves" | "payroll">("attendance");
  const [staffRows, setStaffRows] = useState(staff);
  const [leaves, setLeaves] = useState(initialLeaves);
  const [payrolls] = useState(initialPayrolls);
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [busy, setBusy] = useState(false);

  const presentCount = staffRows.filter((s) => s.todayStatus === "PRESENT").length;
  const pendingLeaves = leaves.filter((l) => l.status === "PENDING").length;

  async function markAttendance(staffId: string, status: "PRESENT" | "ABSENT" | "LATE") {
    const today = new Date().toISOString().slice(0, 10);
    const res = await fetch("/api/hr/attendance-payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "STAFF_ATTENDANCE", staffId, date: today, status }),
    });
    if (res.ok) {
      setStaffRows((prev) => prev.map((s) => (s.id === staffId ? { ...s, todayStatus: status } : s)));
    }
  }

  async function resolveLeave(id: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch("/api/communication/leaves", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setLeaves((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    }
  }

  async function runPayroll() {
    setBusy(true);
    try {
      const res = await fetch("/api/hr/attendance-payroll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: "RUN_PAYROLL", month }),
      });
      if (res.ok) window.location.reload();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Total Staff</p><p className="text-2xl font-bold">{staffRows.length}</p></div><Users className="h-7 w-7 text-indigo-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Present Today</p><p className="text-2xl font-bold text-emerald-700">{presentCount}</p></div><CalendarCheck2 className="h-7 w-7 text-emerald-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Pending Leaves</p><p className="text-2xl font-bold text-amber-600">{pendingLeaves}</p></div><Briefcase className="h-7 w-7 text-amber-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Payroll Runs</p><p className="text-2xl font-bold">{payrolls.length}</p></div><IndianRupee className="h-7 w-7 text-blue-600" /></CardContent></Card>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant={tab === "attendance" ? "default" : "outline"} size="sm" onClick={() => setTab("attendance")}>
          Staff Directory &amp; Attendance
        </Button>
        <Button variant={tab === "leaves" ? "default" : "outline"} size="sm" onClick={() => setTab("leaves")}>
          Leave Approvals ({pendingLeaves})
        </Button>
        <Button variant={tab === "payroll" ? "default" : "outline"} size="sm" onClick={() => setTab("payroll")}>
          Monthly Payroll
        </Button>
      </div>

      {tab === "attendance" && (
        <Card>
          <CardHeader><CardTitle>Daily Staff Attendance</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {staffRows.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">No staff profiles found in this campus.</p>
            ) : (
              staffRows.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{s.name}</p>
                    <p className="text-xs text-slate-500">{s.employeeId} · {s.designation} · {s.department}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={s.todayStatus === "PRESENT" ? "success" : s.todayStatus === "ABSENT" ? "danger" : "warning"}>
                      {s.todayStatus}
                    </Badge>
                    <Button size="sm" variant="outline" onClick={() => markAttendance(s.id, "PRESENT")}>Present</Button>
                    <Button size="sm" variant="outline" onClick={() => markAttendance(s.id, "LATE")}>Late</Button>
                    <Button size="sm" variant="outline" onClick={() => markAttendance(s.id, "ABSENT")}>Absent</Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "leaves" && (
        <Card>
          <CardHeader><CardTitle>Staff &amp; Faculty Leave Queue</CardTitle></CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {leaves.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">No staff leave requests submitted yet.</p>
            ) : (
              leaves.map((l) => (
                <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{l.applicantName} <span className="text-xs font-normal text-slate-500">({l.role})</span></p>
                    <p className="text-xs text-slate-500">{l.fromDate} → {l.toDate} · {l.reason}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"}>{l.status}</Badge>
                    {l.status === "PENDING" && (
                      <>
                        <Button size="sm" onClick={() => resolveLeave(l.id, "APPROVED")}><Check className="h-3.5 w-3.5" /> Approve</Button>
                        <Button size="sm" variant="outline" onClick={() => resolveLeave(l.id, "REJECTED")}><X className="h-3.5 w-3.5" /> Reject</Button>
                      </>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}

      {tab === "payroll" && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <CardTitle>Payroll Runs</CardTitle>
              <div className="flex items-center gap-2">
                <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" />
                <Button size="sm" onClick={runPayroll} disabled={busy}>
                  {busy ? "Processing..." : "Run Monthly Payroll"}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {payrolls.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">No payroll runs recorded yet. Select a month and run payroll.</p>
            ) : (
              payrolls.map((p) => (
                <div key={p.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{p.staffName}</p>
                    <p className="text-xs text-slate-500">Month: {p.month} · Unpaid Leave Days: {p.unpaidLeaveDays}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-semibold text-emerald-700">{formatCurrencyINR(p.netPay)}</span>
                    <Badge variant="success">{p.status}</Badge>
                    <Button size="sm" variant="outline" onClick={() => window.print()}>
                      <Printer className="h-3.5 w-3.5" /> Print Slip
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
