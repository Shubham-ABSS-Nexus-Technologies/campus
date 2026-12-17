"use client";

import React, { useState } from "react";
import { Download, Mail } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

interface DefaulterRow {
  invoiceId: string;
  studentId: string;
  studentName: string;
  className: string;
  invoiceNumber: string;
  dueAmount: number;
  daysOverdue: number;
}

export function AdminAnalyticsClient({
  classAttendance,
  lowAttendanceStudents,
  subjectPerformance,
  defaulters,
}: {
  classAttendance: Array<{ className: string; pct: number }>;
  lowAttendanceStudents: Array<{ id: string; name: string; className: string; pct: number }>;
  subjectPerformance: Array<{ subject: string; avgPct: number; passRate: number }>;
  defaulters: DefaulterRow[];
}) {
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());

  function exportCsv() {
    const rows = [
      ["Student", "Class", "Invoice No", "Due Amount (INR)", "Days Overdue"],
      ...defaulters.map((d) => [d.studentName, d.className, d.invoiceNumber, d.dueAmount, d.daysOverdue]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "fee-defaulters.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function sendReminder(d: DefaulterRow) {
    const res = await fetch("/api/admin/analytics/remind", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        studentId: d.studentId,
        invoiceNumber: d.invoiceNumber,
        dueAmount: d.dueAmount,
      }),
    });
    if (res.ok) {
      setSentIds((prev) => new Set(prev).add(d.invoiceId));
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Class-Wise Attendance Health</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {classAttendance.length === 0 ? (
              <p className="text-sm text-slate-500">No attendance records yet.</p>
            ) : (
              classAttendance.map((c) => (
                <div key={c.className} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span>{c.className}</span>
                    <span>{c.pct}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className={`h-full rounded-full ${c.pct < 75 ? "bg-red-600" : "bg-emerald-600"}`} style={{ width: `${c.pct}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Subject-Wise Academic Performance</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {subjectPerformance.length === 0 ? (
              <p className="text-sm text-slate-500">No graded exam marks yet.</p>
            ) : (
              subjectPerformance.map((s) => (
                <div key={s.subject} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium">
                    <span>{s.subject}</span>
                    <span>Avg {s.avgPct}% · Pass {s.passRate}%</span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-indigo-600" style={{ width: `${s.avgPct}%` }} />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Low Attendance Students (&lt;75%)</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {lowAttendanceStudents.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">All students currently meet the 75% attendance threshold.</p>
          ) : (
            lowAttendanceStudents.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <span><strong className="text-slate-900">{s.name}</strong> <span className="text-xs text-slate-500">({s.className})</span></span>
                <Badge variant="danger">{s.pct}%</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Fee Defaulters Action Center ({defaulters.length})</CardTitle>
            {defaulters.length > 0 && (
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> Export Defaulters CSV
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {defaulters.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No overdue or pending fee defaulters.</p>
          ) : (
            defaulters.map((d) => (
              <div key={d.invoiceId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{d.studentName} <span className="text-xs font-normal text-slate-500">({d.className})</span></p>
                  <p className="text-xs text-slate-500">Invoice {d.invoiceNumber} · {d.daysOverdue} days overdue</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-red-600">{formatCurrencyINR(d.dueAmount)}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={sentIds.has(d.invoiceId)}
                    onClick={() => sendReminder(d)}
                  >
                    <Mail className="h-3.5 w-3.5" /> {sentIds.has(d.invoiceId) ? "Sent" : "Send Reminder"}
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
