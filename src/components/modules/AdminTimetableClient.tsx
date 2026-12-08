"use client";

import React, { useEffect, useState } from "react";
import { Calendar, Plus, RefreshCw } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;
const PERIODS = [1, 2, 3, 4, 5, 6];

interface SlotRow {
  id: string;
  sectionId: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subjectName: string;
  teacherName: string;
}

interface AffectedSlot {
  slotId: string;
  periodNumber: number;
  time: string;
  className: string;
  subjectName: string;
  originalTeacherId: string;
  originalTeacherName: string;
  assignedSubstitute: { id: string; name: string } | null;
  freeTeachers: Array<{ id: string; name: string }>;
}

export function AdminTimetableClient({
  academicYearId,
  sections,
  subjects,
  teachers,
  initialSlots,
}: {
  academicYearId: string;
  sections: Array<{ id: string; label: string }>;
  subjects: Array<{ id: string; name: string }>;
  teachers: Array<{ id: string; name: string }>;
  initialSlots: SlotRow[];
}) {
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [slots, setSlots] = useState(initialSlots);
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));
  const [affected, setAffected] = useState<AffectedSlot[]>([]);
  const [msg, setMsg] = useState("");
  const [form, setForm] = useState({
    subjectId: subjects[0]?.id ?? "",
    teacherId: teachers[0]?.id ?? "",
    dayOfWeek: "MONDAY",
    periodNumber: "2",
    startTime: "09:20",
    endTime: "10:05",
  });

  function loadSubstitutions(d: string) {
    fetch(`/api/academics/substitutions?date=${d}`)
      .then((r) => r.json())
      .then((data) => setAffected(data.affectedSlots ?? []));
  }

  useEffect(() => {
    loadSubstitutions(subDate);
  }, [subDate]);

  async function addSlot(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/academics/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ academicYearId, sectionId, ...form }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error ?? "Conflict detected");
      return;
    }
    window.location.reload();
  }

  async function assignSub(item: AffectedSlot, substituteTeacherId: string) {
    const res = await fetch("/api/academics/substitutions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        timetableSlotId: item.slotId,
        date: subDate,
        originalTeacherId: item.originalTeacherId,
        substituteTeacherId,
      }),
    });
    if (res.ok) {
      setMsg(`Assigned substitute for ${item.className} P${item.periodNumber}.`);
      loadSubstitutions(subDate);
    }
  }

  const sectionSlots = slots.filter((s) => s.sectionId === sectionId);

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-4 py-2 text-xs font-medium text-amber-900">
          {msg}
        </div>
      )}

      {/* Visual Weekly Grid */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            Weekly Timetable Grid
          </CardTitle>
          <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="w-44">
            {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addSlot} className="grid gap-2 sm:grid-cols-6">
            <Select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </Select>
            <Select value={form.periodNumber} onChange={(e) => setForm({ ...form, periodNumber: e.target.value })}>
              {PERIODS.map((p) => <option key={p} value={p}>Period {p}</option>)}
            </Select>
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              {subjects.map((sub) => <option key={sub.id} value={sub.id}>{sub.name}</option>)}
            </Select>
            <Select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
              {teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
            <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <Button type="submit"><Plus className="h-4 w-4" /> Add Slot</Button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-200 p-2 text-left">Day</th>
                  {PERIODS.map((p) => (
                    <th key={p} className="border border-slate-200 p-2 text-center">Period {p}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day}>
                    <td className="border border-slate-200 p-2 font-semibold text-slate-700">{day.slice(0, 3)}</td>
                    {PERIODS.map((p) => {
                      const sl = sectionSlots.find((x) => x.dayOfWeek === day && x.periodNumber === p);
                      return (
                        <td key={p} className="border border-slate-200 p-2 text-center">
                          {sl ? (
                            <div className="rounded bg-blue-50 p-1.5">
                              <p className="font-semibold text-blue-900">{sl.subjectName}</p>
                              <p className="text-[10px] text-blue-700">{sl.teacherName}</p>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Daily Substitution Desk */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <RefreshCw className="h-5 w-5 text-amber-600" />
            Daily Substitution Desk
          </CardTitle>
          <Input type="date" value={subDate} onChange={(e) => setSubDate(e.target.value)} className="w-40" />
        </CardHeader>
        <CardContent>
          {affected.length === 0 ? (
            <p className="text-sm text-slate-500">
              No absent teachers with scheduled periods on {subDate}. (Mark a teacher Absent in Staff &amp; HR to test substitutions.)
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {affected.map((item) => (
                <div key={item.slotId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {item.className} · Period {item.periodNumber} ({item.subjectName})
                    </p>
                    <p className="text-xs text-slate-500">
                      Absent: {item.originalTeacherName} · {item.time}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {item.assignedSubstitute ? (
                      <Badge variant="success">Covered by {item.assignedSubstitute.name}</Badge>
                    ) : (
                      item.freeTeachers.map((ft) => (
                        <Button key={ft.id} size="sm" variant="outline" onClick={() => assignSub(item, ft.id)}>
                          Assign {ft.name}
                        </Button>
                      ))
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
