"use client";

import React, { useEffect, useState } from "react";
import { BellRing, CheckCheck, Save } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

type AttStatus = "PRESENT" | "ABSENT" | "LATE";

interface RosterRow {
  studentId: string;
  rollNumber: number;
  name: string;
  admissionNumber: string;
  status: AttStatus;
  alertSentAt: string | null;
}

export function AttendanceRegisterClient({
  sections,
  defaultSectionId,
}: {
  sections: { id: string; label: string }[];
  defaultSectionId?: string;
}) {
  const [sectionId, setSectionId] = useState(defaultSectionId ?? sections[0]?.id ?? "");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [roster, setRoster] = useState<RosterRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState("");

  useEffect(() => {
    if (!sectionId) return;
    setLoading(true);
    fetch(`/api/attendance?sectionId=${sectionId}&date=${date}`)
      .then((r) => r.json())
      .then((d) => {
        setRoster(d.roster ?? []);
        setLoading(false);
      });
  }, [sectionId, date]);

  function setStudentStatus(studentId: string, status: AttStatus) {
    setRoster((prev) =>
      prev.map((row) => (row.studentId === studentId ? { ...row, status } : row))
    );
  }

  function markAllPresent() {
    setRoster((prev) => prev.map((row) => ({ ...row, status: "PRESENT" })));
  }

  async function handleSave() {
    setSaving(true);
    setBanner("");
    const res = await fetch("/api/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        date,
        records: roster.map((r) => ({ studentId: r.studentId, status: r.status })),
      }),
    });
    const data = await res.json();
    setSaving(false);
    if (res.ok) {
      setBanner(data.message);
    } else {
      setBanner(data.error ?? "Failed to save attendance");
    }
  }

  const presentCount = roster.filter((r) => r.status === "PRESENT").length;
  const absentCount = roster.filter((r) => r.status === "ABSENT").length;
  const lateCount = roster.filter((r) => r.status === "LATE").length;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-wrap">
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
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-40"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={markAllPresent}>
              <CheckCheck className="h-4 w-4" /> All Present
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || roster.length === 0}>
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save & Notify"}
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap gap-2">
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

                  <div className="flex items-center gap-1.5">
                    {(
                      [
                        ["PRESENT", "Present", "bg-emerald-600 text-white border-emerald-600"],
                        ["ABSENT", "Absent", "bg-red-600 text-white border-red-600"],
                        ["LATE", "Late", "bg-amber-500 text-white border-amber-500"],
                      ] as const
                    ).map(([statusKey, label, activeClass]) => (
                      <button
                        key={statusKey}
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
