"use client";

import React, { useMemo, useState } from "react";
import { AlertTriangle, Calendar, CheckCircle2, Clock, XCircle } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export interface StudentAttendanceRow {
  id: string;
  date: string;
  status: string;
  lateMinutes: number | null;
  subjectName: string | null;
  remarks: string | null;
}

export function StudentAttendanceClient({ records }: { records: StudentAttendanceRow[] }) {
  const [filterStatus, setFilterStatus] = useState<"ALL" | "PRESENT" | "ABSENT" | "LATE">("ALL");
  const [filterSubject, setFilterSubject] = useState<string>("ALL");

  const total = records.length;
  const present = records.filter((r) => r.status === "PRESENT").length;
  const late = records.filter((r) => r.status === "LATE").length;
  const absent = records.filter((r) => r.status === "ABSENT").length;
  const pct = total > 0 ? Math.round(((present + late) / total) * 100) : 0;

  const subjectSummary = useMemo(() => {
    const map = new Map<string, { total: number; presentOrLate: number; lateMins: number }>();
    for (const r of records) {
      if (!r.subjectName) continue;
      const prev = map.get(r.subjectName) ?? { total: 0, presentOrLate: 0, lateMins: 0 };
      prev.total++;
      if (r.status === "PRESENT" || r.status === "LATE") prev.presentOrLate++;
      if (r.status === "LATE" && r.lateMinutes) prev.lateMins += r.lateMinutes;
      map.set(r.subjectName, prev);
    }
    return Array.from(map.entries()).map(([subject, stats]) => ({
      subject,
      total: stats.total,
      presentOrLate: stats.presentOrLate,
      pct: Math.round((stats.presentOrLate / stats.total) * 100),
      lateMins: stats.lateMins,
    }));
  }, [records]);

  const subjectOptions = useMemo(
    () => Array.from(new Set(records.map((r) => r.subjectName).filter(Boolean))) as string[],
    [records]
  );

  const filtered = useMemo(() => {
    return records.filter((r) => {
      if (filterStatus !== "ALL" && r.status !== filterStatus) return false;
      if (filterSubject !== "ALL") {
        if (filterSubject === "__DAILY__" && r.subjectName !== null) return false;
        if (filterSubject !== "__DAILY__" && r.subjectName !== filterSubject) return false;
      }
      return true;
    });
  }, [records, filterStatus, filterSubject]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Attendance Summary &amp; Date-Wise Log</h1>
        <p className="text-sm text-slate-500">
          Check exact dates you were Present, Absent, or Late (with minutes late) — across Daily Roll Call and Subject-wise sessions.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Overall Attendance</p>
              <p className={`text-2xl font-bold mt-1 ${total > 0 && pct < 75 ? "text-red-600" : "text-emerald-700"}`}>
                {total > 0 ? `${pct}%` : "No Data"}
              </p>
            </div>
            <Calendar className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Present Days</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{present}</p>
            </div>
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Late Arrivals</p>
              <p className="text-2xl font-bold text-amber-600 mt-1">{late}</p>
            </div>
            <Clock className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Absent Days</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{absent}</p>
            </div>
            <XCircle className="h-7 w-7 text-red-600" />
          </CardContent>
        </Card>
      </div>

      {/* Subject-Wise Breakdown (only when subject-wise records exist) */}
      {subjectSummary.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Subject-Wise Attendance Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subjectSummary.map((s) => (
              <div key={s.subject} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-slate-900">{s.subject}</span>
                  {s.pct < 75 ? (
                    <Badge variant="danger" className="gap-1">
                      <AlertTriangle className="h-3 w-3" /> {s.pct}%
                    </Badge>
                  ) : (
                    <Badge variant="success">{s.pct}%</Badge>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Attended {s.presentOrLate} / {s.total} classes
                  {s.lateMins > 0 ? ` · Total Late: ${s.lateMins} mins` : ""}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {/* Filterable Date-by-Date Log */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Date-Wise Attendance Log ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {(["ALL", "PRESENT", "ABSENT", "LATE"] as const).map((st) => (
              <Button
                key={st}
                size="sm"
                variant={filterStatus === st ? "default" : "outline"}
                onClick={() => setFilterStatus(st)}
              >
                {st === "ALL" ? "All" : st === "PRESENT" ? `Present (${present})` : st === "ABSENT" ? `Absent (${absent})` : `Late (${late})`}
              </Button>
            ))}
            {subjectOptions.length > 0 && (
              <select
                value={filterSubject}
                onChange={(e) => setFilterSubject(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              >
                <option value="ALL">All Modes / Subjects</option>
                <option value="__DAILY__">Daily Attendance Only</option>
                {subjectOptions.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            )}
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No attendance records match this filter yet.</p>
          ) : (
            filtered.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-semibold text-slate-900">
                      {new Date(r.date).toLocaleDateString("en-IN", {
                        weekday: "short",
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </p>
                    <Badge variant="outline">{r.subjectName ?? "Daily Roll Call"}</Badge>
                  </div>
                  {r.remarks && <p className="text-xs text-slate-500 mt-0.5">{r.remarks}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {r.status === "LATE" && r.lateMinutes ? (
                    <Badge variant="warning">LATE · {r.lateMinutes} mins late</Badge>
                  ) : (
                    <Badge
                      variant={
                        r.status === "PRESENT" ? "success" : r.status === "ABSENT" ? "danger" : "warning"
                      }
                    >
                      {r.status}
                    </Badge>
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
