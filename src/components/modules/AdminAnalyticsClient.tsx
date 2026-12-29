"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Mail, Search, ExternalLink } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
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
  remindersEnabled = true,
  classAttendance,
  lowAttendanceStudents,
  subjectPerformance,
  defaulters,
}: {
  remindersEnabled?: boolean;
  classAttendance: Array<{ className: string; pct: number }>;
  lowAttendanceStudents: Array<{ id: string; name: string; className: string; pct: number }>;
  subjectPerformance: Array<{ subject: string; avgPct: number; passRate: number }>;
  defaulters: DefaulterRow[];
}) {
  const [sentIds, setSentIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [classFilter, setClassFilter] = useState("");

  const classOptions = useMemo(() => {
    const set = new Set<string>();
    lowAttendanceStudents.forEach((s) => set.add(s.className));
    defaulters.forEach((d) => set.add(d.className));
    return Array.from(set).sort();
  }, [lowAttendanceStudents, defaulters]);

  const filteredLowAttendance = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return lowAttendanceStudents.filter(
      (s) =>
        (!classFilter || s.className === classFilter) &&
        (!q || s.name.toLowerCase().includes(q) || s.className.toLowerCase().includes(q))
    );
  }, [lowAttendanceStudents, searchQuery, classFilter]);

  const filteredDefaulters = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return defaulters.filter(
      (d) =>
        (!classFilter || d.className === classFilter) &&
        (!q ||
          d.studentName.toLowerCase().includes(q) ||
          d.invoiceNumber.toLowerCase().includes(q) ||
          d.className.toLowerCase().includes(q))
    );
  }, [defaulters, searchQuery, classFilter]);

  function exportCsv() {
    const rows = [
      ["Student", "Class", "Invoice No", "Due Amount (INR)", "Days Overdue"],
      ...filteredDefaulters.map((d) => [d.studentName, d.className, d.invoiceNumber, d.dueAmount, d.daysOverdue]),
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

      {/* Filter Bar for Defaulters & Low Attendance */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Filter students or invoice #..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="w-full sm:w-48"
        >
          <option value="">All Classes</option>
          {classOptions.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </Select>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Low Attendance Students (&lt;75%) · {filteredLowAttendance.length}</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filteredLowAttendance.length === 0 ? (
            <p className="py-3 text-sm text-slate-500">All matching students currently meet the 75% attendance threshold.</p>
          ) : (
            filteredLowAttendance.map((s) => (
              <div key={s.id} className="flex items-center justify-between py-2.5 text-sm">
                <Link href={`/admin/students/${s.id}`} className="inline-flex items-center gap-1.5 hover:text-red-700">
                  <strong className="text-slate-900">{s.name}</strong>
                  <span className="text-xs text-slate-500">({s.className})</span>
                  <ExternalLink className="h-3 w-3 text-slate-400" />
                </Link>
                <Badge variant="danger">{s.pct}%</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Fee Defaulters Action Center ({filteredDefaulters.length})</CardTitle>
            {filteredDefaulters.length > 0 && (
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> Export Defaulters CSV
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filteredDefaulters.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No overdue or pending fee defaulters matching filters.</p>
          ) : (
            filteredDefaulters.map((d) => (
              <div key={d.invoiceId} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <Link href={`/admin/students/${d.studentId}`} className="font-semibold text-slate-900 hover:text-red-700 inline-flex items-center gap-1">
                    {d.studentName}
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </Link>{" "}
                  <span className="text-xs font-normal text-slate-500">({d.className})</span>
                  <p className="text-xs text-slate-500">Invoice {d.invoiceNumber} · {d.daysOverdue} days overdue</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-red-600">{formatCurrencyINR(d.dueAmount)}</span>
                  {remindersEnabled ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={sentIds.has(d.invoiceId)}
                      onClick={() => sendReminder(d)}
                    >
                      <Mail className="h-3.5 w-3.5" /> {sentIds.has(d.invoiceId) ? "Sent" : "Send Reminder"}
                    </Button>
                  ) : (
                    <Badge variant="outline">Growth Plan for Reminders</Badge>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
