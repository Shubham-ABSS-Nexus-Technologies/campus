"use client";

import React, { useEffect, useState } from "react";
import { BellRing, BookOpen, Calendar, CheckCheck, Clock, Save } from "lucide-react";
import { Button, Card, CardContent, CardHeader, Input, Select, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type AttStatus = "PRESENT" | "ABSENT" | "LATE" | null;

interface RosterRow {
  studentId: string;
  rollNumber: number;
  name: string;
  admissionNumber: string;
  status: AttStatus;
  lateMinutes: number | null;
  alertSentAt: string | null;
}

export function AttendanceRegisterClient({
  sections,
  subjects = [],
  defaultSectionId,
  defaultMode = "DAILY",
  allowModeSwitch = false,
}: {
  sections: { id: string; label: string }[];
  subjects?: { id: string; name: string }[];
  defaultSectionId?: string;
  defaultMode?: "DAILY" | "SUBJECT_WISE";
  allowModeSwitch?: boolean;
}) {
  const [sectionId, setSectionId] = useState(defaultSectionId ?? sections[0]?.id ?? "");
  const [mode, setMode] = useState<"DAILY" | "SUBJECT_WISE">(
    defaultMode === "SUBJECT_WISE" && subjects.length > 0 ? "SUBJECT_WISE" : "DAILY"
  );
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [hadSavedRecords, setHadSavedRecords] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [banner, setBanner] = useState("");

  const activeSubjectId = mode === "SUBJECT_WISE" && subjectId ? subjectId : "";

  useEffect(() => {
    if (!sectionId) return;
    setLoading(true);
    setBanner("");
    const qs = new URLSearchParams({ sectionId, date });
    if (activeSubjectId) qs.set("subjectId", activeSubjectId);
    fetch(`/api/attendance?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        const rows: RosterRow[] = d.roster ?? [];
        setRoster(rows);
        setHadSavedRecords(rows.some((r) => r.status !== null));
        setLoading(false);
      });
  }, [sectionId, date, activeSubjectId]);

  function setStudentStatus(studentId: string, status: AttStatus) {
    setRoster((prev) =>
      prev.map((row) =>
        row.studentId === studentId
          ? {
              ...row,
              status,
              lateMinutes: status === "LATE" ? row.lateMinutes ?? 15 : null,
            }
          : row
      )
    );
  }

  function setStudentLateMinutes(studentId: string, mins: number) {
    setRoster((prev) =>
      prev.map((row) =>
        row.studentId === studentId
          ? { ...row, lateMinutes: Math.max(1, Math.min(300, mins)) }
          : row
      )
    );
  }

  function markAllPresent() {
    setRoster((prev) => prev.map((row) => ({ ...row, status: "PRESENT", lateMinutes: null })));
  }

  function markAllNotMarked() {
    setRoster((prev) => prev.map((row) => ({ ...row, status: null, lateMinutes: null })));
  }

  async function handleSave() {
    const markedCount = roster.filter((r) => r.status !== null).length;
    if (markedCount === 0 && !hadSavedRecords) {
      setBanner("Please mark at least one student (Present, Absent, or Late) before saving.");
      return;
    }

    setSaving(true);
    setBanner("");
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        subjectId: activeSubjectId || null,
        date,
        records: roster.map((r) => ({
          studentId: r.studentId,
          status: r.status,
          lateMinutes: r.status === "LATE" ? r.lateMinutes ?? 15 : null,
        })),
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok) {
      setHadSavedRecords(markedCount > 0);
      setBanner(data.message);
    } else {
      setBanner(data.error ?? "Failed to save attendance");
    }
  }

  async function handleModeSwitch(nextMode: "DAILY" | "SUBJECT_WISE") {
    if (!allowModeSwitch || nextMode === mode) return;
    setMode(nextMode);
    setSwitchingMode(true);
    try {
      const res = await fetch("/api/attendance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attendanceMode: nextMode }),
      });
      const data = await res.json();
      if (res.ok && data.message) {
        setBanner(data.message);
      }
    } finally {
      setSwitchingMode(false);
    }
  }

  const notMarkedCount = roster.filter((r) => r.status === null).length;
  const presentCount = roster.filter((r) => r.status === "PRESENT").length;
  const absentCount = roster.filter((r) => r.status === "ABSENT").length;
  const lateCount = roster.filter((r) => r.status === "LATE").length;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-wrap gap-3">
          {/* Option 1 (Main): Daily Once Attendance | Option 2: Subject-Wise Attendance — Admin Only */}
          {allowModeSwitch && (
            <div className="flex flex-wrap items-center gap-2 w-full border-b border-slate-100 pb-3">
              <button
                type="button"
                disabled={switchingMode}
                onClick={() => void handleModeSwitch("DAILY")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-60",
                  mode === "DAILY"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )}
              >
                <Calendar className="h-3.5 w-3.5" />
                Option 1: Daily Once Attendance (Main)
              </button>
              <button
                type="button"
                disabled={subjects.length === 0 || switchingMode}
                onClick={() => void handleModeSwitch("SUBJECT_WISE")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer disabled:opacity-50",
                  mode === "SUBJECT_WISE"
                    ? "border-red-600 bg-red-600 text-white"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                )}
              >
                <BookOpen className="h-3.5 w-3.5" />
                Option 2: Subject-Wise Attendance
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <Select
              value={sectionId}
              onChange={(e) => setSectionId(e.target.value)}
              className="w-48"
            >
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
            {mode === "SUBJECT_WISE" && subjects.length > 0 && (
              <Select
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
                className="w-48"
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </Select>
            )}
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <Button variant="outline" size="sm" onClick={markAllNotMarked} disabled={roster.length === 0}>
              Clear / Not Marked
            </Button>
            <Button variant="outline" size="sm" onClick={markAllPresent} disabled={roster.length === 0}>
              <CheckCheck className="h-4 w-4" /> All Present
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || roster.length === 0}>
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save & Notify"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              Mode: {mode === "SUBJECT_WISE" ? subjects.find((s) => s.id === activeSubjectId)?.name ?? "Subject" : "Daily Roll Call"}
            </Badge>
            <Badge variant="outline">Not Marked: {notMarkedCount}</Badge>
            <Badge variant="success">Present: {presentCount}</Badge>
            <Badge variant="danger">Absent: {absentCount}</Badge>
            <Badge variant="warning">Late: {lateCount}</Badge>
          </div>

          {banner && (
            <div className="flex items-center gap-2 rounded-lg bg-blue-50 border border-blue-200 px-4 py-2.5 text-xs font-medium text-blue-800">
              <BellRing className="h-4 w-4 shrink-0" />
              {banner}
            </div>
          )}

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading section roster...</p>
          ) : roster.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">No active students in this section.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {roster.map((row) => (
                <div
                  key={row.studentId}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {row.rollNumber}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-400">{row.admissionNumber}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        [null, "Not Marked", "bg-slate-700 text-white border-slate-700"],
                        ["PRESENT", "Present", "bg-emerald-600 text-white border-emerald-600"],
                        ["ABSENT", "Absent", "bg-red-600 text-white border-red-600"],
                        ["LATE", "Late", "bg-amber-500 text-white border-amber-500"],
                      ] as const
                    ).map(([statusKey, label, activeClass]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setStudentStatus(row.studentId, statusKey)}
                        className={cn(
                          "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer",
                          row.status === statusKey
                            ? activeClass
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        )}
                      >
                        {label}
                      </button>
                    ))}
                    {row.status === "LATE" && (
                      <div className="flex items-center gap-1 ml-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1">
                        <Clock className="h-3.5 w-3.5 text-amber-700" />
                        <input
                          type="number"
                          min={1}
                          max={300}
                          value={row.lateMinutes ?? 15}
                          onChange={(e) => setStudentLateMinutes(row.studentId, Number(e.target.value) || 1)}
                          className="w-12 bg-transparent text-xs font-bold text-amber-900 focus:outline-none text-right"
                          aria-label="Minutes late"
                        />
                        <span className="text-[11px] font-medium text-amber-800">min</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
