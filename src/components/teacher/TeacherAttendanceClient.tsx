"use client";

import React, { useMemo, useState } from "react";
import { Download, CheckCircle2, XCircle, Clock } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { AttendanceRegisterClient } from "@/components/modules/AttendanceRegisterClient";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

interface HistoryRow {
  id: string;
  date: string;
  studentName: string;
  sectionLabel: string;
  subjectName: string | null;
  status: string;
  lateMinutes: number | null;
  remarks: string | null;
}

interface LeaveRow {
  id: string;
  studentName: string;
  applicantName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
}

export function TeacherAttendanceClient({
  isCollege,
  attendanceMode = "DAILY",
  initialTab = "mark",
  sections,
  subjects = [],
  defaultSectionId,
  history,
  initialLeaves,
}: {
  isCollege: boolean;
  attendanceMode?: "DAILY" | "SUBJECT_WISE";
  initialTab?: string;
  sections: Array<{ id: string; label: string }>;
  subjects?: Array<{ id: string; name: string }>;
  defaultSectionId?: string;
  history: HistoryRow[];
  initialLeaves: LeaveRow[];
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [leaves, setLeaves] = useState(initialLeaves);
  const [toast, setToast] = useState("");

  const filteredHistory = useMemo(() => {
    return history.filter((h) => {
      const d = h.date.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    });
  }, [history, fromDate, toDate]);

  function exportCsv() {
    const header = "Date,Student,Class,Mode/Subject,Status,LateMinutes,Remarks\n";
    const rows = filteredHistory
      .map((r) =>
        [
          r.date.slice(0, 10),
          `"${r.studentName.replace(/"/g, '""')}"`,
          `"${r.sectionLabel}"`,
          `"${r.subjectName ?? "Daily Roll Call"}"`,
          r.status,
          r.lateMinutes ?? "",
          `"${(r.remarks ?? "").replace(/"/g, '""')}"`,
        ].join(",")
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `attendance-history-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleLeaveAction(id: string, status: "APPROVED" | "REJECTED") {
    setToast("");
    const res = await fetch("/api/communication/leaves", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setLeaves((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
      setToast(`Leave request ${status.toLowerCase()}.`);
    }
  }

  const pendingLeaves = leaves.filter((l) => l.status === "PENDING").length;

  const tabs = [
    { id: "mark", label: "Mark Attendance" },
    { id: "history", label: "Attendance History" },
    { id: "leaves", label: isCollege ? "Leave & OD Approvals" : "Student Leave Approvals", badge: pendingLeaves || undefined },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Attendance &amp; Student Leaves</h1>
        <p className="text-sm text-slate-500">
          {isCollege
            ? "Lecture/batch attendance register, history export, and student OD / medical leave approvals."
            : "30-second class attendance, date-range logs, and student leave approvals."}
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {toast && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {toast}
        </div>
      )}

      {activeTab === "mark" && (
        <AttendanceRegisterClient
          sections={sections}
          subjects={subjects}
          defaultSectionId={defaultSectionId}
          defaultMode={attendanceMode}
          allowModeSwitch={false}
        />
      )}

      {activeTab === "history" && (
        <Card>
          <CardHeader className="flex-wrap">
            <CardTitle>Attendance History Log</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className="w-36 h-8 text-xs" />
              <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className="w-36 h-8 text-xs" />
              <Button size="sm" variant="outline" onClick={exportCsv}>
                <Download className="h-3.5 w-3.5" /> Export CSV
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {filteredHistory.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="py-2 pr-4">Date</th>
                      <th className="py-2 pr-4">Student</th>
                      <th className="py-2 pr-4">Class / Mode</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredHistory.map((h) => (
                      <tr key={h.id}>
                        <td className="py-2 pr-4 text-xs text-slate-600">
                          {new Date(h.date).toLocaleDateString("en-IN")}
                        </td>
                        <td className="py-2 pr-4 font-semibold text-slate-900">{h.studentName}</td>
                        <td className="py-2 pr-4 text-xs text-slate-600">
                          {h.sectionLabel} · {h.subjectName ?? "Daily"}
                        </td>
                        <td className="py-2 pr-4">
                          <Badge variant={h.status === "PRESENT" ? "success" : h.status === "LATE" ? "warning" : "danger"}>
                            {h.status === "LATE" && h.lateMinutes ? `LATE (${h.lateMinutes}m late)` : h.status}
                          </Badge>
                        </td>
                        <td className="py-2 text-xs text-slate-500">{h.remarks ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No attendance records match this date range.</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "leaves" && (
        <div className="space-y-3">
          {leaves.length > 0 ? (
            leaves.map((l) => (
              <Card key={l.id}>
                <CardContent className="p-4 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 text-red-600" />
                      <span className="text-sm font-bold text-slate-900">{l.studentName}</span>
                      <Badge
                        variant={
                          l.status === "APPROVED"
                            ? "success"
                            : l.status === "REJECTED"
                            ? "danger"
                            : "warning"
                        }
                      >
                        {l.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-600">{l.reason}</p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(l.fromDate).toLocaleDateString("en-IN")} – {new Date(l.toDate).toLocaleDateString("en-IN")} · By {l.applicantName}
                    </p>
                  </div>
                  {l.status === "PENDING" && (
                    <div className="flex gap-2">
                      <Button size="sm" onClick={() => handleLeaveAction(l.id, "APPROVED")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleLeaveAction(l.id, "REJECTED")}>
                        <XCircle className="h-3.5 w-3.5 text-red-600" /> Reject
                      </Button>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          ) : (
            <Card>
              <CardContent className="p-6 text-sm text-slate-500">
                No student leave or OD requests pending.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
