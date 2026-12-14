"use client";

import React, { useMemo, useState } from "react";
import { BarChart3, Download, Printer, AlertTriangle, Award } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Select } from "@/components/ui/primitives";

export interface TeacherMarkAnalyticsRow {
  id: string;
  termName: string;
  className: string;
  subjectName: string;
  studentId: string;
  studentName: string;
  rollNumber: number;
  marksObtained: number;
  maxMarks: number;
  grade: string | null;
}

export interface StudentAttendanceSummaryRow {
  studentId: string;
  studentName: string;
  rollNumber: number;
  className: string;
  attendancePct: number;
}

export function TeacherPerformanceReports({
  marks,
  attendanceSummaries,
}: {
  marks: TeacherMarkAnalyticsRow[];
  attendanceSummaries: StudentAttendanceSummaryRow[];
}) {
  const terms = useMemo(() => Array.from(new Set(marks.map((m) => m.termName))), [marks]);
  const [selectedTerm, setSelectedTerm] = useState(terms[0] ?? "");
  const [hoveredSubject, setHoveredSubject] = useState<string | null>(null);

  const activeTerm = selectedTerm || terms[0] || "";
  const termMarks = useMemo(
    () => (activeTerm ? marks.filter((m) => m.termName === activeTerm) : marks),
    [marks, activeTerm]
  );

  // Subject averages for bar chart
  const subjectAverages = useMemo(() => {
    const map = new Map<string, { totalPct: number; count: number }>();
    for (const m of termMarks) {
      const pct = m.maxMarks > 0 ? (m.marksObtained / m.maxMarks) * 100 : 0;
      const cur = map.get(m.subjectName) ?? { totalPct: 0, count: 0 };
      cur.totalPct += pct;
      cur.count += 1;
      map.set(m.subjectName, cur);
    }
    return Array.from(map.entries()).map(([subject, val]) => ({
      subject,
      avgPct: Math.round(val.totalPct / val.count),
      entries: val.count,
    }));
  }, [termMarks]);

  // Consolidated student report combining exam avg + attendance %
  const studentReportRows = useMemo(() => {
    const attMap = new Map(attendanceSummaries.map((a) => [a.studentId, a]));
    const markByStudent = new Map<
      string,
      { name: string; roll: number; cls: string; obtained: number; max: number }
    >();

    for (const m of termMarks) {
      const cur = markByStudent.get(m.studentId) ?? {
        name: m.studentName,
        roll: m.rollNumber,
        cls: m.className,
        obtained: 0,
        max: 0,
      };
      cur.obtained += m.marksObtained;
      cur.max += m.maxMarks;
      markByStudent.set(m.studentId, cur);
    }

    const allIds = Array.from(
      new Set([...attendanceSummaries.map((a) => a.studentId), ...markByStudent.keys()])
    );

    return allIds
      .map((id) => {
        const att = attMap.get(id);
        const mk = markByStudent.get(id);
        const examPct = mk && mk.max > 0 ? Math.round((mk.obtained / mk.max) * 100) : null;
        const attendancePct = att?.attendancePct ?? 100;
        const atRisk = (examPct !== null && examPct < 40) || attendancePct < 75;
        return {
          studentId: id,
          name: mk?.name ?? att?.studentName ?? "Student",
          rollNumber: mk?.roll ?? att?.rollNumber ?? 0,
          className: mk?.cls ?? att?.className ?? "—",
          examPct,
          attendancePct,
          atRisk,
        };
      })
      .sort((a, b) => a.rollNumber - b.rollNumber);
  }, [termMarks, attendanceSummaries]);

  const gradedStudents = studentReportRows.filter((r) => r.examPct !== null);
  const classAvgPct =
    gradedStudents.length > 0
      ? Math.round(
          gradedStudents.reduce((s, r) => s + (r.examPct ?? 0), 0) / gradedStudents.length
        )
      : 0;
  const passRatePct =
    gradedStudents.length > 0
      ? Math.round(
          (gradedStudents.filter((r) => (r.examPct ?? 0) >= 33).length / gradedStudents.length) *
            100
        )
      : 0;
  const topStudent = [...gradedStudents].sort((a, b) => (b.examPct ?? 0) - (a.examPct ?? 0))[0];
  const atRiskCount = studentReportRows.filter((r) => r.atRisk).length;

  function exportReportCsv() {
    const header = "Roll No,Student Name,Class,Exam Average %,Attendance %,Status\n";
    const rows = studentReportRows
      .map((r) =>
        [
          r.rollNumber,
          `"${r.name.replace(/"/g, '""')}"`,
          `"${r.className}"`,
          r.examPct !== null ? `${r.examPct}%` : "Not Graded",
          `${r.attendancePct}%`,
          r.atRisk ? "Needs Attention" : "On Track",
        ].join(",")
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `class-performance-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Class Average</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {gradedStudents.length > 0 ? `${classAvgPct}%` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs font-medium text-slate-500">Pass Rate</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">
              {gradedStudents.length > 0 ? `${passRatePct}%` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Top Performer</p>
              <p className="text-sm font-bold text-slate-900 mt-1 truncate max-w-[160px]">
                {topStudent ? `${topStudent.name} (${topStudent.examPct}%)` : "No marks yet"}
              </p>
            </div>
            <Award className="h-6 w-6 text-amber-500 shrink-0" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Needs Attention</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{atRiskCount}</p>
            </div>
            <AlertTriangle className="h-6 w-6 text-red-500 shrink-0" />
          </CardContent>
        </Card>
      </div>

      {/* Subject-Wise Performance Chart */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="h-5 w-5 text-red-600" />
            Subject-Wise Class Performance
          </CardTitle>
          {terms.length > 1 && (
            <Select
              value={activeTerm}
              onChange={(e) => setSelectedTerm(e.target.value)}
              className="w-48 h-8 text-xs"
            >
              {terms.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </Select>
          )}
        </CardHeader>
        <CardContent className="space-y-3">
          {subjectAverages.length > 0 ? (
            subjectAverages.map((item) => {
              const color =
                item.avgPct >= 75 ? "bg-emerald-500" : item.avgPct >= 50 ? "bg-amber-500" : "bg-red-500";
              return (
                <div
                  key={item.subject}
                  onMouseEnter={() => setHoveredSubject(item.subject)}
                  onMouseLeave={() => setHoveredSubject(null)}
                  className="space-y-1 rounded-md p-1.5 hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-800">{item.subject}</span>
                    <span className="font-medium text-slate-600">
                      Avg: {item.avgPct}% ({item.entries} graded)
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${color}`}
                      style={{ width: `${Math.min(100, item.avgPct)}%` }}
                    />
                  </div>
                  {hoveredSubject === item.subject && (
                    <p className="text-[11px] text-slate-500">
                      Average class score in {item.subject}: {item.avgPct}% across {item.entries} student record(s).
                    </p>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-sm text-slate-500">
              No graded marks available yet. Enter marks in &ldquo;Bulk Marks Entry&rdquo; to see subject analytics.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Consolidated Class Performance & Attendance Report */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="text-base">Class Performance &amp; Attendance Report</CardTitle>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportReportCsv}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </Button>
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-3.5 w-3.5" /> Print Report
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {studentReportRows.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Roll #</th>
                    <th className="py-2 pr-4">Student Name</th>
                    <th className="py-2 pr-4">Class / Batch</th>
                    <th className="py-2 pr-4">Exam Avg</th>
                    <th className="py-2 pr-4">Attendance</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentReportRows.map((r) => (
                    <tr key={r.studentId}>
                      <td className="py-2 pr-4 font-mono text-xs">{r.rollNumber}</td>
                      <td className="py-2 pr-4 font-semibold text-slate-900">{r.name}</td>
                      <td className="py-2 pr-4 text-xs text-slate-600">{r.className}</td>
                      <td className="py-2 pr-4 font-medium">
                        {r.examPct !== null ? `${r.examPct}%` : "—"}
                      </td>
                      <td className="py-2 pr-4">
                        <Badge variant={r.attendancePct < 75 ? "danger" : "success"}>
                          {r.attendancePct}%
                        </Badge>
                      </td>
                      <td className="py-2">
                        <Badge variant={r.atRisk ? "warning" : "success"}>
                          {r.atRisk ? "Needs Attention" : "On Track"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No student performance or attendance data available yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
