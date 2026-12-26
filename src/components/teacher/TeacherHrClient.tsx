"use client";

import React, { useState } from "react";
import { Briefcase, Wallet, Send, Printer } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface StaffLeaveRow {
  id: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
}

interface PayslipRow {
  id: string;
  month: string;
  basicSalary: number;
  allowances: number;
  deductions: number;
  netPay: number;
  status: string;
  paidAt: string;
}

export function TeacherHrClient({
  isCollege,
  initialLeaves,
  payslips,
}: {
  isCollege: boolean;
  initialLeaves: StaffLeaveRow[];
  payslips: PayslipRow[];
}) {
  const [activeTab, setActiveTab] = useState("leave");
  const [leaves, setLeaves] = useState(initialLeaves);
  const [leaveType, setLeaveType] = useState("CASUAL");
  const [fromDate, setFromDate] = useState(new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [msg, setMsg] = useState("");

  const approvedLeaves = leaves.filter((l) => l.status === "APPROVED");
  const casualUsed = approvedLeaves.filter((l) => l.reason.startsWith("[CASUAL]") || !l.reason.startsWith("[")).length;
  const sickUsed = approvedLeaves.filter((l) => l.reason.startsWith("[SICK]")).length;
  const dutyUsed = approvedLeaves.filter((l) => l.reason.startsWith("[DUTY]") || l.reason.startsWith("[OD]")).length;

  const casualLeft = Math.max(0, 6 - casualUsed);
  const sickLeft = Math.max(0, 6 - sickUsed);
  const dutyLeft = Math.max(0, (isCollege ? 8 : 4) - dutyUsed);

  const tabs = [
    { id: "leave", label: "Apply & Track Leave", badge: leaves.length || undefined },
    { id: "payslips", label: "Payslips", badge: payslips.length || undefined },
  ];

  async function applyLeave(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/communication/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fromDate, toDate, reason: `[${leaveType}] ${reason}` }),
    });
    if (res.ok) {
      setLeaves((prev) => [
        {
          id: `lv-${Date.now()}`,
          fromDate,
          toDate,
          reason: `[${leaveType}] ${reason}`,
          status: "PENDING",
        },
        ...prev,
      ]);
      setReason("");
      setMsg("Leave application submitted for Principal / HR approval.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">My Leave &amp; HR</h1>
        <p className="text-sm text-slate-500">
          Track leave balances, submit leave requests, and download monthly salary slips.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {activeTab === "leave" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Casual Leave Remaining</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{casualLeft} / 6 days</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">Sick Leave Remaining</p>
                <p className="text-2xl font-bold text-emerald-700 mt-1">{sickLeft} / 6 days</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-4">
                <p className="text-xs text-slate-500">{isCollege ? "Academic Duty Leave" : "Earned Leave"}</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{dutyLeft} days</p>
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="h-5 w-5 text-red-600" />
                  Leave History
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {leaves.length > 0 ? (
                  leaves.map((l) => (
                    <div key={l.id} className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{l.reason}</p>
                        <p className="text-xs text-slate-500">
                          {new Date(l.fromDate).toLocaleDateString("en-IN")} – {new Date(l.toDate).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <Badge
                        variant={
                          l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"
                        }
                      >
                        {l.status}
                      </Badge>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No leave applications submitted yet.</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Apply for Leave</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={applyLeave} className="space-y-3">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Leave Type</label>
                    <Select value={leaveType} onChange={(e) => setLeaveType(e.target.value)}>
                      <option value="CASUAL">Casual Leave</option>
                      <option value="SICK">Sick Leave</option>
                      <option value="DUTY">{isCollege ? "Duty / Conference Leave" : "Earned Leave"}</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">From Date</label>
                    <Input type="date" required value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">To Date</label>
                    <Input type="date" required value={toDate} onChange={(e) => setToDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Reason</label>
                    <Input required value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Personal / medical note..." />
                  </div>
                  <Button type="submit" className="w-full"><Send className="h-4 w-4" /> Submit Leave</Button>
                </form>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {activeTab === "payslips" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-red-600" />
              Monthly Salary Slips
            </CardTitle>
          </CardHeader>
          <CardContent>
            {payslips.length > 0 ? (
              <div className="space-y-3">
                {payslips.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-slate-100 bg-slate-50 p-4 text-sm">
                    <div>
                      <p className="font-bold text-slate-900">Salary Slip — {p.month}</p>
                      <p className="text-xs text-slate-500">
                        Basic: ₹{p.basicSalary.toLocaleString("en-IN")} · Allowances: ₹{p.allowances.toLocaleString("en-IN")} · Deductions: ₹{p.deductions.toLocaleString("en-IN")}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-base font-bold text-emerald-700">₹{p.netPay.toLocaleString("en-IN")}</span>
                      <Badge variant="success">{p.status}</Badge>
                      <Button size="sm" variant="outline" onClick={() => window.print()}>
                        <Printer className="h-3.5 w-3.5" /> Print
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No payroll slips generated for your profile yet.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
