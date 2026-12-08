"use client";

import React, { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { Button, Card, CardContent, CardHeader, Select, Input, Badge } from "@/components/ui/primitives";

interface MarkRow {
  studentId: string;
  name: string;
  rollNumber: number;
  sectionName: string;
  theoryMarks: number;
  practicalMarks: number;
  totalMarks: number;
  grade: string;
  isAbsent: boolean;
}

export function TeacherMarksClient({
  schedules,
}: {
  schedules: Array<{ id: string; label: string; theoryMax: number; practicalMax: number }>;
}) {
  const [scheduleId, setScheduleId] = useState(schedules[0]?.id ?? "");
  const [rows, setRows] = useState<MarkRow[]>([]);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!scheduleId) return;
    fetch(`/api/exams/marks?examScheduleId=${scheduleId}`)
      .then((r) => r.json())
      .then((d) => setRows(d.rows ?? []));
  }, [scheduleId]);

  function updateRow(studentId: string, field: "theoryMarks" | "practicalMarks", val: string) {
    const num = Number(val) || 0;
    setRows((prev) =>
      prev.map((r) =>
        r.studentId === studentId
          ? {
              ...r,
              [field]: num,
              totalMarks:
                field === "theoryMarks" ? num + r.practicalMarks : r.theoryMarks + num,
            }
          : r
      )
    );
  }

  async function handleSave() {
    setSaving(true);
    setMsg("");
    const res = await fetch("/api/exams/marks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        examScheduleId: scheduleId,
        entries: rows.map((r) => ({
          studentId: r.studentId,
          theoryMarks: r.theoryMarks,
          practicalMarks: r.practicalMarks,
          isAbsent: r.isAbsent,
        })),
      }),
    });
    setSaving(false);
    if (res.ok) {
      setMsg("Marks saved, CBSE grades calculated, and AuditLog recorded.");
      const refreshed = await fetch(`/api/exams/marks?examScheduleId=${scheduleId}`).then((r) => r.json());
      setRows(refreshed.rows ?? []);
    }
  }

  const currentSched = schedules.find((s) => s.id === scheduleId);

  return (
    <Card>
      <CardHeader className="flex-wrap">
        <Select value={scheduleId} onChange={(e) => setScheduleId(e.target.value)} className="max-w-md">
          {schedules.map((s) => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </Select>
        <Button size="sm" onClick={handleSave} disabled={saving || rows.length === 0}>
          <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Marks"}
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {msg && (
          <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
            {msg}
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-4">Roll</th>
                <th className="py-2 pr-4">Student</th>
                <th className="py-2 pr-4">Theory (/{currentSched?.theoryMax ?? 80})</th>
                <th className="py-2 pr-4">Practical (/{currentSched?.practicalMax ?? 20})</th>
                <th className="py-2 pr-4">Total</th>
                <th className="py-2">Grade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.studentId}>
                  <td className="py-2 pr-4 font-semibold">{r.sectionName}-{r.rollNumber}</td>
                  <td className="py-2 pr-4 font-medium text-slate-900">{r.name}</td>
                  <td className="py-2 pr-4">
                    <Input
                      type="number"
                      min={0}
                      max={currentSched?.theoryMax ?? 80}
                      value={r.theoryMarks}
                      onChange={(e) => updateRow(r.studentId, "theoryMarks", e.target.value)}
                      className="w-24"
                    />
                  </td>
                  <td className="py-2 pr-4">
                    <Input
                      type="number"
                      min={0}
                      max={currentSched?.practicalMax ?? 20}
                      value={r.practicalMarks}
                      onChange={(e) => updateRow(r.studentId, "practicalMarks", e.target.value)}
                      className="w-24"
                    />
                  </td>
                  <td className="py-2 pr-4 font-bold text-slate-900">{r.totalMarks}</td>
                  <td className="py-2">
                    <Badge variant="default">{r.grade || "—"}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
