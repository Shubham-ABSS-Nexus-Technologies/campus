"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Calendar, Clock, Plus, RefreshCw, Trash2, Utensils } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { buildDailyBellSchedule, type SchoolBellConfig } from "@/lib/timetable-bell";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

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
  initialBellConfig,
  sections,
  subjects,
  teachers,
  initialSlots,
}: {
  academicYearId: string;
  initialBellConfig: SchoolBellConfig;
  sections: Array<{ id: string; label: string }>;
  subjects: Array<{ id: string; name: string }>;
  teachers: Array<{ id: string; name: string }>;
  initialSlots: SlotRow[];
}) {
  const [bellConfig, setBellConfig] = useState<SchoolBellConfig>(initialBellConfig);
  const [bellSaving, setBellSaving] = useState(false);

  const dailyBlocks = useMemo(() => buildDailyBellSchedule(bellConfig), [bellConfig]);
  const periodBlocks = useMemo(() => dailyBlocks.filter((b) => b.kind === "PERIOD"), [dailyBlocks]);

  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [slots, setSlots] = useState(initialSlots);
  const [subDate, setSubDate] = useState(new Date().toISOString().slice(0, 10));
  const [affected, setAffected] = useState<AffectedSlot[]>([]);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const firstPeriod = periodBlocks[0];
  const [form, setForm] = useState({
    subjectId: subjects[0]?.id ?? "",
    teacherId: teachers[0]?.id ?? "",
    dayOfWeek: "MONDAY",
    periodNumber: String(firstPeriod?.periodNumber ?? 1),
    startTime: firstPeriod?.startTime ?? "08:00",
    endTime: firstPeriod?.endTime ?? "08:45",
  });

  function loadSubstitutions(d: string) {
    fetch(`/api/academics/substitutions?date=${d}`)
      .then((r) => r.json())
      .then((data) => setAffected(data.affectedSlots ?? []));
  }

  useEffect(() => {
    loadSubstitutions(subDate);
  }, [subDate]);

  function handlePeriodChange(pStr: string) {
    const pNum = Number(pStr);
    const match = periodBlocks.find((b) => b.periodNumber === pNum);
    setForm((prev) => ({
      ...prev,
      periodNumber: pStr,
      startTime: match?.startTime ?? prev.startTime,
      endTime: match?.endTime ?? prev.endTime,
    }));
  }

  async function saveBellConfig(e: React.FormEvent) {
    e.preventDefault();
    setBellSaving(true);
    setMsg("");
    setErrMsg("");
    try {
      const res = await fetch("/api/academics/timetable/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bellConfig),
      });
      if (!res.ok) {
        const d = await res.json();
        setErrMsg(d.error ?? "Failed to save bell timings.");
        return;
      }
      setMsg(
        `School bell saved: ${bellConfig.periodsPerDay} classes/day (${bellConfig.periodMinutes} min each) + ${bellConfig.lunchDurationMinutes} min Lunch Break after Period ${bellConfig.lunchAfterPeriod}.`
      );
    } finally {
      setBellSaving(false);
    }
  }

  async function addSlot(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErrMsg("");
    const res = await fetch("/api/academics/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ academicYearId, sectionId, ...form }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrMsg(typeof data.error === "string" ? data.error : "Conflict detected");
      return;
    }
    window.location.reload();
  }

  async function deleteSlot(id: string) {
    const res = await fetch(`/api/academics/timetable?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSlots((prev) => prev.filter((s) => s.id !== id));
      setMsg("Timetable slot removed.");
    }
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
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}

      {/* School Bell Timings & Configurable Lunch Break */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Clock className="h-5 w-5 text-red-600" />
            School Bell &amp; Lunch Break Schedule (5–7+ Classes / Day + Custom Lunch Break)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={saveBellConfig} className="grid gap-3 sm:grid-cols-6 items-end">
            <div>
              <label className="text-xs font-semibold text-slate-600">Classes Per Day</label>
              <Select
                value={String(bellConfig.periodsPerDay)}
                onChange={(e) => setBellConfig({ ...bellConfig, periodsPerDay: Number(e.target.value) })}
              >
                {[5, 6, 7, 8, 9].map((n) => (
                  <option key={n} value={n}>{n} Classes / Day</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">School Start Time</label>
              <Input
                type="time"
                value={bellConfig.startTime}
                onChange={(e) => setBellConfig({ ...bellConfig, startTime: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Each Class Duration</label>
              <Select
                value={String(bellConfig.periodMinutes)}
                onChange={(e) => setBellConfig({ ...bellConfig, periodMinutes: Number(e.target.value) })}
              >
                {[35, 40, 45, 50, 55, 60].map((m) => (
                  <option key={m} value={m}>{m} mins</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Lunch After Class</label>
              <Select
                value={String(bellConfig.lunchAfterPeriod)}
                onChange={(e) => setBellConfig({ ...bellConfig, lunchAfterPeriod: Number(e.target.value) })}
              >
                {[2, 3, 4, 5].map((p) => (
                  <option key={p} value={p}>After Period {p}</option>
                ))}
              </Select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Lunch Break (Mins)</label>
              <Input
                type="number"
                min="0"
                max="120"
                value={String(bellConfig.lunchDurationMinutes)}
                onChange={(e) => setBellConfig({ ...bellConfig, lunchDurationMinutes: Number(e.target.value) || 0 })}
                placeholder="45 or 60"
              />
            </div>
            <Button type="submit" disabled={bellSaving}>
              {bellSaving ? "Saving..." : "Save Bell Schedule"}
            </Button>
          </form>

          <div className="flex flex-wrap gap-2 text-[11px]">
            {dailyBlocks.map((b, idx) =>
              b.kind === "LUNCH" ? (
                <span key={idx} className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-800">
                  <Utensils className="h-3 w-3" /> {b.label} ({b.startTime}–{b.endTime})
                </span>
              ) : (
                <span key={idx} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-700">
                  P{b.periodNumber}: {b.startTime}–{b.endTime}
                </span>
              )
            )}
          </div>
        </CardContent>
      </Card>

      {/* Visual Weekly Grid */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-blue-600" />
            Weekly Timetable Grid ({bellConfig.periodsPerDay} Periods + Lunch Break)
          </CardTitle>
          <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="w-44">
            {sections.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={addSlot} className="grid gap-2 sm:grid-cols-7">
            <Select value={form.dayOfWeek} onChange={(e) => setForm({ ...form, dayOfWeek: e.target.value })}>
              {DAYS.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </Select>
            <Select value={form.periodNumber} onChange={(e) => handlePeriodChange(e.target.value)}>
              {periodBlocks.map((p) => (
                <option key={p.periodNumber} value={p.periodNumber}>
                  Period {p.periodNumber} ({p.startTime})
                </option>
              ))}
            </Select>
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              {subjects.map((sub) => (
                <option key={sub.id} value={sub.id}>{sub.name}</option>
              ))}
            </Select>
            <Select value={form.teacherId} onChange={(e) => setForm({ ...form, teacherId: e.target.value })}>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </Select>
            <Input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
            <Input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
            <Button type="submit">
              <Plus className="h-4 w-4" /> Add Slot
            </Button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full border border-slate-200 text-xs">
              <thead className="bg-slate-100">
                <tr>
                  <th className="border border-slate-200 p-2 text-left">Day</th>
                  {dailyBlocks.map((b, idx) =>
                    b.kind === "LUNCH" ? (
                      <th key={`h-lunch-${idx}`} className="border border-amber-200 bg-amber-50 p-2 text-center text-amber-800">
                        <div>LUNCH</div>
                        <div className="text-[10px] font-normal">{b.durationMinutes} min</div>
                      </th>
                    ) : (
                      <th key={`h-p-${b.periodNumber}`} className="border border-slate-200 p-2 text-center">
                        <div>Period {b.periodNumber}</div>
                        <div className="text-[10px] font-normal text-slate-500">{b.startTime}–{b.endTime}</div>
                      </th>
                    )
                  )}
                </tr>
              </thead>
              <tbody>
                {DAYS.map((day) => (
                  <tr key={day}>
                    <td className="border border-slate-200 p-2 font-semibold text-slate-700">{day.slice(0, 3)}</td>
                    {dailyBlocks.map((b, idx) => {
                      if (b.kind === "LUNCH") {
                        return (
                          <td key={`${day}-lunch-${idx}`} className="border border-amber-200 bg-amber-50/70 p-2 text-center text-[10px] font-semibold text-amber-700">
                            Break
                          </td>
                        );
                      }
                      const sl = sectionSlots.find((x) => x.dayOfWeek === day && x.periodNumber === b.periodNumber);
                      return (
                        <td key={`${day}-p-${b.periodNumber}`} className="border border-slate-200 p-2 text-center">
                          {sl ? (
                            <div className="group relative rounded bg-blue-50 p-1.5">
                              <p className="font-semibold text-blue-900">{sl.subjectName}</p>
                              <p className="text-[10px] text-blue-700">{sl.teacherName}</p>
                              <button
                                type="button"
                                onClick={() => deleteSlot(sl.id)}
                                className="mt-1 inline-flex items-center text-[10px] text-slate-400 hover:text-red-600 cursor-pointer"
                                title="Remove Slot"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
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
