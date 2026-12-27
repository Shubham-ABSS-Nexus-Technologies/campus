"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, BellRing, BookOpen, Calendar, CheckCheck, Clock, Lock, Pencil, Save, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, Input, Select, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type AttStatus = "PRESENT" | "ABSENT" | "LATE" | null;

function getLocalTodayStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

interface RosterRow {
  studentId: string;
  rollNumber: number;
  name: string;
  admissionNumber: string;
  enrolledFrom: string;
  isEligibleOnDate: boolean;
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
  const localToday = getLocalTodayStr();
  const [sectionId, setSectionId] = useState(defaultSectionId ?? sections[0]?.id ?? "");
  const [mode, setMode] = useState<"DAILY" | "SUBJECT_WISE">(
    defaultMode === "SUBJECT_WISE" && subjects.length > 0 ? "SUBJECT_WISE" : "DAILY"
  );
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [date, setDate] = useState(localToday);
  const [maxAllowedDate, setMaxAllowedDate] = useState(localToday);
  const [sessionStartDate, setSessionStartDate] = useState("");
  const [isHoliday, setIsHoliday] = useState(false);
  const [dateRangeError, setDateRangeError] = useState<string | null>(null);
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [savedSnapshot, setSavedSnapshot] = useState<RosterRow[]>([]);
  const [isSaved, setIsSaved] = useState(false);
  const [isEditing, setIsEditing] = useState(true);
  const [showUnmarkedHighlight, setShowUnmarkedHighlight] = useState(false);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [switchingMode, setSwitchingMode] = useState(false);
  const [banner, setBanner] = useState("");
  const [bannerError, setBannerError] = useState<string | null>(null);

  const activeSubjectId = mode === "SUBJECT_WISE" && subjectId ? subjectId : "";
  const isLockedForReadOnly = isSaved && !isEditing;

  useEffect(() => {
    if (!sectionId || !date) return;
    setLoading(true);
    setBanner("");
    setBannerError(null);
    setShowUnmarkedHighlight(false);
    const qs = new URLSearchParams({ sectionId, date });
    if (activeSubjectId) qs.set("subjectId", activeSubjectId);
    fetch(`/api/attendance?${qs.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        const rows: RosterRow[] = d.roster ?? [];
        const alreadySaved = rows.some((r) => r.isEligibleOnDate && r.status !== null);
        setRoster(rows);
        setSavedSnapshot(rows);
        setIsSaved(alreadySaved);
        setIsEditing(!alreadySaved);
        setMaxAllowedDate(d.maxAllowedDate ?? localToday);
        setSessionStartDate(d.sessionStartDate ?? "");
        setIsHoliday(Boolean(d.isHoliday));
        setDateRangeError(d.dateRangeError ?? d.error ?? null);
        setLoading(false);
      });
  }, [sectionId, date, activeSubjectId, localToday]);

  function setStudentStatus(studentId: string, status: AttStatus) {
    if (isLockedForReadOnly) return;
    setBannerError(null);
    setRoster((prev) =>
      prev.map((row) =>
        row.studentId === studentId && row.isEligibleOnDate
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
    if (isLockedForReadOnly) return;
    setRoster((prev) =>
      prev.map((row) =>
        row.studentId === studentId && row.isEligibleOnDate
          ? { ...row, lateMinutes: Math.max(1, Math.min(300, mins)) }
          : row
      )
    );
  }

  function markAllPresent() {
    if (isLockedForReadOnly) return;
    setBannerError(null);
    setShowUnmarkedHighlight(false);
    setRoster((prev) =>
      prev.map((row) =>
        row.isEligibleOnDate ? { ...row, status: "PRESENT", lateMinutes: null } : row
      )
    );
  }

  function markAllNotMarked() {
    if (isLockedForReadOnly) return;
    setBanner("");
    setBannerError(null);
    setShowUnmarkedHighlight(false);
    setRoster((prev) =>
      prev.map((row) =>
        row.isEligibleOnDate ? { ...row, status: null, lateMinutes: null } : row
      )
    );
  }

  function startEditing() {
    if (dateRangeError || eligibleRoster.length === 0) return;
    setBanner("");
    setBannerError(null);
    setShowUnmarkedHighlight(false);
    setIsEditing(true);
  }

  function cancelEditing() {
    setRoster(savedSnapshot);
    setIsEditing(false);
    setBanner("");
    setBannerError(null);
    setShowUnmarkedHighlight(false);
  }

  async function handleSave() {
    if (isLockedForReadOnly) return;
    if (dateRangeError) {
      setBannerError(dateRangeError);
      return;
    }

    const eligibleRows = roster.filter((r) => r.isEligibleOnDate);
    if (eligibleRows.length === 0) {
      setBannerError("No students were enrolled in this class on the selected date.");
      return;
    }

    const unmarkedRows = eligibleRows.filter((r) => r.status === null);
    if (unmarkedRows.length > 0) {
      setShowUnmarkedHighlight(true);
      const previewNames = unmarkedRows
        .slice(0, 3)
        .map((r) => r.name)
        .join(", ");
      const extra = unmarkedRows.length > 3 ? ` +${unmarkedRows.length - 3} more` : "";
      setBannerError(
        `${unmarkedRows.length} student(s) are still Not Marked (${previewNames}${extra}). Please mark every student as Present, Absent, or Late before saving.`
      );
      return;
    }

    setShowUnmarkedHighlight(false);
    setSaving(true);
    setBanner("");
    setBannerError(null);
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        subjectId: activeSubjectId || null,
        date,
        records: eligibleRows.map((r) => ({
          studentId: r.studentId,
          status: r.status,
          lateMinutes: r.status === "LATE" ? r.lateMinutes ?? 15 : null,
        })),
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok) {
      setSavedSnapshot(roster);
      setIsSaved(true);
      setIsEditing(false);
      setBanner(data.message);
    } else {
      setBannerError(data.error ?? "Failed to save attendance");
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

  const eligibleRoster = roster.filter((r) => r.isEligibleOnDate);
  const lockedCount = roster.length - eligibleRoster.length;
  const notMarkedCount = eligibleRoster.filter((r) => r.status === null).length;
  const presentCount = eligibleRoster.filter((r) => r.status === "PRESENT").length;
  const absentCount = eligibleRoster.filter((r) => r.status === "ABSENT").length;
  const lateCount = eligibleRoster.filter((r) => r.status === "LATE").length;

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
              min={sessionStartDate || undefined}
              max={maxAllowedDate || localToday}
              onChange={(e) => setDate(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {isLockedForReadOnly ? (
              <Button
                size="sm"
                variant="outline"
                onClick={startEditing}
                disabled={Boolean(dateRangeError) || eligibleRoster.length === 0}
                className="border-red-200 text-red-700 hover:bg-red-50"
              >
                <Pencil className="h-4 w-4" /> Edit Attendance
              </Button>
            ) : (
              <>
                {isSaved && (
                  <Button variant="outline" size="sm" onClick={cancelEditing} disabled={saving}>
                    <X className="h-4 w-4" /> Cancel
                  </Button>
                )}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={markAllNotMarked}
                  disabled={Boolean(dateRangeError) || eligibleRoster.length === 0}
                >
                  Clear / Not Marked
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={markAllPresent}
                  disabled={Boolean(dateRangeError) || eligibleRoster.length === 0}
                >
                  <CheckCheck className="h-4 w-4" /> All Present
                </Button>
                <Button
                  size="sm"
                  onClick={handleSave}
                  disabled={saving || Boolean(dateRangeError) || eligibleRoster.length === 0}
                >
                  <Save className="h-4 w-4" /> {saving ? "Saving..." : isSaved ? "Update & Notify" : "Save & Notify"}
                </Button>
              </>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">
              Mode: {mode === "SUBJECT_WISE" ? subjects.find((s) => s.id === activeSubjectId)?.name ?? "Subject" : "Daily Roll Call"}
            </Badge>
            {isLockedForReadOnly && (
              <Badge variant="success">
                <Lock className="h-3 w-3 mr-1" /> Saved · Click Edit to Update
              </Badge>
            )}
            <Badge variant="outline">Not Marked: {notMarkedCount}</Badge>
            <Badge variant="success">Present: {presentCount}</Badge>
            <Badge variant="danger">Absent: {absentCount}</Badge>
            <Badge variant="warning">Late: {lateCount}</Badge>
            {lockedCount > 0 && (
              <Badge variant="outline" className="border-slate-300 text-slate-600">
                <Lock className="h-3 w-3 mr-1" /> Not Yet Joined: {lockedCount}
              </Badge>
            )}
          </div>

          {dateRangeError && (
            <div
              className={cn(
                "flex items-center gap-2 rounded-lg border px-4 py-2.5 text-xs font-semibold",
                isHoliday
                  ? "bg-amber-50 border-amber-200 text-amber-800"
                  : "bg-red-50 border-red-200 text-red-700"
              )}
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {dateRangeError}
            </div>
          )}

          {bannerError && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              {bannerError}
            </div>
          )}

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
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 py-3 transition-colors",
                    !row.isEligibleOnDate && "opacity-65",
                    showUnmarkedHighlight &&
                      row.isEligibleOnDate &&
                      row.status === null &&
                      "border-l-4 border-l-red-500 bg-red-50/40 pl-3 rounded-r-lg"
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700">
                      {row.rollNumber}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{row.name}</p>
                      <p className="text-xs text-slate-400">
                        {row.admissionNumber} · Joined {row.enrolledFrom}
                      </p>
                    </div>
                  </div>

                  {!row.isEligibleOnDate ? (
                    <Badge variant="outline" className="border-slate-300 bg-slate-100 text-slate-600">
                      <Lock className="h-3 w-3 mr-1" />
                      {isHoliday
                        ? "Holiday · Locked"
                        : dateRangeError
                          ? "Date Locked"
                          : `Joined on ${row.enrolledFrom} · Locked`}
                    </Badge>
                  ) : (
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
                          disabled={isLockedForReadOnly}
                          onClick={() => setStudentStatus(row.studentId, statusKey)}
                          className={cn(
                            "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                            isLockedForReadOnly ? "cursor-not-allowed opacity-85" : "cursor-pointer",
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
                            disabled={isLockedForReadOnly}
                            value={row.lateMinutes ?? 15}
                            onChange={(e) => setStudentLateMinutes(row.studentId, Number(e.target.value) || 1)}
                            className="w-12 bg-transparent text-xs font-bold text-amber-900 focus:outline-none text-right disabled:cursor-not-allowed"
                            aria-label="Minutes late"
                          />
                          <span className="text-[11px] font-medium text-amber-800">min</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
