"use client";

import React, { useState } from "react";
import { Trash2, Plus, CheckCircle2, Wand2, ShieldAlert, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { ModalPortal } from "@/components/ui/ScreenModal";

interface YearItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isCurrent: boolean;
}

interface ClassLevelItem {
  id: string;
  name: string;
  displayOrder: number;
}

interface StaffItem {
  id: string;
  designation: string;
  user: { name: string };
}

interface SectionItem {
  id: string;
  name: string;
  capacity: number;
  classLevel: { name: string };
  academicYear: { name: string };
  classTeacher: { user: { name: string } } | null;
  _count: { students: number };
}

interface SubjectItem {
  id: string;
  name: string;
  code: string;
  type: string;
}

interface SlotItem {
  id: string;
  dayOfWeek: string;
  periodNumber: number;
  startTime: string;
  endTime: string;
  room: string | null;
  section: { id: string; name: string; classLevel: { name: string } };
  subject: { name: string };
  teacher: { user: { name: string } };
}

export function AcademicsManagerClient({
  initialYears,
  classLevels,
  initialSections,
  initialSubjects,
  staff,
  initialSlots,
}: {
  initialYears: YearItem[];
  classLevels: ClassLevelItem[];
  initialSections: SectionItem[];
  initialSubjects: SubjectItem[];
  staff: StaffItem[];
  initialSlots: SlotItem[];
}) {
  const [tab, setTab] = useState<"years" | "sections" | "subjects" | "timetable">("sections");
  const [years, setYears] = useState(initialYears);
  const [sections, setSections] = useState(initialSections);
  const [subjects, setSubjects] = useState(initialSubjects);
  const [slots, setSlots] = useState(initialSlots);
  const [msg, setMsg] = useState("");

  // Secure Class/Section Delete Modal State (never 1-click)
  const [deleteTarget, setDeleteTarget] = useState<SectionItem | null>(null);
  const [deleteConfirmText, setDeleteConfirmText] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  const currentYearId = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";

  // Form states
  const [yearForm, setYearForm] = useState({ name: "", startDate: "", endDate: "", isCurrent: true });
  const [secForm, setSecForm] = useState({
    academicYearId: currentYearId,
    classLevelId: classLevels[0]?.id ?? "",
    name: "A",
    capacity: "40",
    classTeacherId: staff[0]?.id ?? "",
  });
  const [subForm, setSubForm] = useState({ name: "", code: "", type: "CORE" });
  const [slotForm, setSlotForm] = useState({
    academicYearId: currentYearId,
    sectionId: sections[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    teacherId: staff[0]?.id ?? "",
    dayOfWeek: "MONDAY",
    periodNumber: "1",
    startTime: "08:30",
    endTime: "09:15",
    room: "Room 101",
  });

  async function addYear(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/academics/years", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(yearForm),
    });
    if (res.ok) {
      const data = await fetch("/api/academics/years").then((r) => r.json());
      setYears(data.years);
      setYearForm({ name: "", startDate: "", endDate: "", isCurrent: false });
      setMsg("Academic year saved.");
    }
  }

  async function setCurrentYear(id: string) {
    await fetch("/api/academics/years", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    const data = await fetch("/api/academics/years").then((r) => r.json());
    setYears(data.years);
  }

  async function addSection(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/academics/sections", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(secForm),
    });
    if (res.ok) {
      const data = await fetch("/api/academics/sections").then((r) => r.json());
      setSections(data.sections);
      setMsg("Section created.");
    } else {
      const err = await res.json();
      setMsg(err.error ?? "Failed to create section");
    }
  }

  function openDeleteSectionModal(section: SectionItem) {
    setDeleteTarget(section);
    setDeleteConfirmText("");
    setDeletePassword("");
    setDeleteError("");
  }

  async function confirmDeleteSection(e: React.FormEvent) {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleteError("");

    if (deleteTarget._count.students > 0) {
      setDeleteError(
        `Cannot delete "${deleteTarget.classLevel.name} - ${deleteTarget.name}" while ${deleteTarget._count.students} student(s) are enrolled.`
      );
      return;
    }
    if (deleteConfirmText.trim().toUpperCase() !== "DELETE") {
      setDeleteError('Please type DELETE in the confirmation box.');
      return;
    }
    if (!deletePassword) {
      setDeleteError("Please enter your Admin account password.");
      return;
    }

    setDeleteBusy(true);
    try {
      const res = await fetch("/api/academics/sections", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: deleteTarget.id,
          confirmText: deleteConfirmText.trim(),
          password: deletePassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setDeleteError(data.error ?? "Failed to delete class section.");
        return;
      }
      setSections((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      setMsg(`Deleted class section "${deleteTarget.classLevel.name} - ${deleteTarget.name}" (audit-logged).`);
      setDeleteTarget(null);
      setDeletePassword("");
    } finally {
      setDeleteBusy(false);
    }
  }

  async function addSubject(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/academics/subjects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(subForm),
    });
    if (res.ok) {
      const data = await fetch("/api/academics/subjects").then((r) => r.json());
      setSubjects(data.subjects);
      setSubForm({ name: "", code: "", type: "CORE" });
      setMsg("Subject added.");
    }
  }

  async function deleteSubject(id: string) {
    if (!window.confirm("Are you sure you want to delete this subject?")) return;
    const res = await fetch(`/api/academics/subjects?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSubjects((prev) => prev.filter((s) => s.id !== id));
    }
  }

  async function addSlot(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/academics/timetable", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(slotForm),
    });
    if (res.ok) {
      const data = await fetch("/api/academics/timetable").then((r) => r.json());
      setSlots(data.slots);
      setMsg("Timetable slot added.");
    } else {
      const err = await res.json();
      setMsg(err.error ?? "Slot conflict");
    }
  }

  async function deleteSlot(id: string) {
    if (!window.confirm("Are you sure you want to delete this timetable slot?")) return;
    const res = await fetch(`/api/academics/timetable?id=${id}`, { method: "DELETE" });
    if (res.ok) {
      setSlots((prev) => prev.filter((s) => s.id !== id));
    }
  }

  const [quickLoading, setQuickLoading] = useState(false);

  async function runQuickAutoSetup() {
    setQuickLoading(true);
    setMsg("");
    try {
      const res = await fetch("/api/academics/quick-setup", { method: "POST" });
      const data = await res.json();
      if (res.ok) {
        const [secRes, subRes, yrRes] = await Promise.all([
          fetch("/api/academics/sections").then((r) => r.json()),
          fetch("/api/academics/subjects").then((r) => r.json()),
          fetch("/api/academics/years").then((r) => r.json()),
        ]);
        if (secRes.sections) setSections(secRes.sections);
        if (subRes.subjects) setSubjects(subRes.subjects);
        if (yrRes.years) setYears(yrRes.years);
        setMsg(data.message ?? "Quick auto-setup completed!");
      } else {
        setMsg(data.error ?? "Auto-setup failed.");
      }
    } finally {
      setQuickLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap gap-2">
        {(
          [
            ["sections", `Sections (${sections.length})`],
            ["subjects", `Subjects (${subjects.length})`],
            ["timetable", `Timetable (${slots.length})`],
            ["years", `Academic Years (${years.length})`],
          ] as const
        ).map(([key, label]) => (
          <Button
            key={key}
            variant={tab === key ? "default" : "outline"}
            size="sm"
            onClick={() => {
              setTab(key);
              setMsg("");
            }}
          >
            {label}
          </Button>
        ))}
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={quickLoading}
          onClick={runQuickAutoSetup}
        >
          <Wand2 className="h-3.5 w-3.5" />
          {quickLoading ? "Auto-Setting Up..." : "1-Click Auto-Setup (Sections A/B & Subjects)"}
        </Button>
      </div>

      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {tab === "years" && (
        <Card>
          <CardHeader>
            <CardTitle>Academic Sessions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={addYear} className="grid gap-3 sm:grid-cols-4">
              <Input
                placeholder="e.g. 2027-2028"
                required
                value={yearForm.name}
                onChange={(e) => setYearForm({ ...yearForm, name: e.target.value })}
              />
              <Input
                type="date"
                required
                value={yearForm.startDate}
                onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })}
              />
              <Input
                type="date"
                required
                value={yearForm.endDate}
                onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })}
              />
              <Button type="submit">
                <Plus className="h-4 w-4" /> Add Session
              </Button>
            </form>
            <div className="divide-y divide-slate-100">
              {years.map((y) => (
                <div key={y.id} className="flex items-center justify-between py-3 text-sm">
                  <div>
                    <span className="font-semibold text-slate-900">{y.name}</span>
                    <span className="ml-3 text-xs text-slate-500">
                      {y.startDate.slice(0, 10)} to {y.endDate.slice(0, 10)}
                    </span>
                  </div>
                  {y.isCurrent ? (
                    <Badge variant="success">
                      <CheckCircle2 className="mr-1 h-3 w-3" /> Current Session
                    </Badge>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setCurrentYear(y.id)}>
                      Set Current
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "sections" && (
        <Card>
          <CardHeader>
            <CardTitle>Classes (Nursery–12) & Sections</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={addSection} className="grid gap-3 sm:grid-cols-5">
              <Select
                value={secForm.classLevelId}
                onChange={(e) => setSecForm({ ...secForm, classLevelId: e.target.value })}
              >
                {classLevels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Section (A, B, C)"
                required
                value={secForm.name}
                onChange={(e) => setSecForm({ ...secForm, name: e.target.value })}
              />
              <Input
                type="number"
                placeholder="Capacity"
                required
                value={secForm.capacity}
                onChange={(e) => setSecForm({ ...secForm, capacity: e.target.value })}
              />
              <Select
                value={secForm.classTeacherId}
                onChange={(e) => setSecForm({ ...secForm, classTeacherId: e.target.value })}
              >
                <option value="">No Class Teacher</option>
                {staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.user.name}
                  </option>
                ))}
              </Select>
              <Button type="submit">
                <Plus className="h-4 w-4" /> Add Section
              </Button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Class & Section</th>
                    <th className="py-2 pr-4">Session</th>
                    <th className="py-2 pr-4">Class Teacher</th>
                    <th className="py-2 pr-4">Strength</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sections.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {s.classLevel.name} - {s.name}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">{s.academicYear.name}</td>
                      <td className="py-2.5 pr-4 text-slate-600">
                        {s.classTeacher?.user.name ?? "Unassigned"}
                      </td>
                      <td className="py-2.5 pr-4">
                        <Badge variant="outline">
                          {s._count.students} / {s.capacity}
                        </Badge>
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openDeleteSectionModal(s)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          title="Delete Class Section (Protected)"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "subjects" && (
        <Card>
          <CardHeader>
            <CardTitle>Subjects Master</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={addSubject} className="grid gap-3 sm:grid-cols-4">
              <Input
                placeholder="Subject Name (e.g. Physics)"
                required
                value={subForm.name}
                onChange={(e) => setSubForm({ ...subForm, name: e.target.value })}
              />
              <Input
                placeholder="Code (e.g. PHY-11)"
                required
                value={subForm.code}
                onChange={(e) => setSubForm({ ...subForm, code: e.target.value })}
              />
              <Select
                value={subForm.type}
                onChange={(e) => setSubForm({ ...subForm, type: e.target.value })}
              >
                <option value="CORE">Core</option>
                <option value="ELECTIVE">Elective</option>
                <option value="CO_SCHOLASTIC">Co-Scholastic</option>
              </Select>
              <Button type="submit">
                <Plus className="h-4 w-4" /> Add Subject
              </Button>
            </form>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {subjects.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{sub.name}</p>
                    <p className="text-xs text-slate-500">
                      {sub.code} · {sub.type}
                    </p>
                  </div>
                  <button
                    onClick={() => deleteSubject(sub.id)}
                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "timetable" && (
        <Card>
          <CardHeader>
            <CardTitle>Weekly Timetable Builder</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={addSlot} className="grid gap-3 sm:grid-cols-4">
              <Select
                value={slotForm.sectionId}
                onChange={(e) => setSlotForm({ ...slotForm, sectionId: e.target.value })}
              >
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.classLevel.name} - {s.name}
                  </option>
                ))}
              </Select>
              <Select
                value={slotForm.subjectId}
                onChange={(e) => setSlotForm({ ...slotForm, subjectId: e.target.value })}
              >
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </Select>
              <Select
                value={slotForm.teacherId}
                onChange={(e) => setSlotForm({ ...slotForm, teacherId: e.target.value })}
              >
                {staff.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.user.name}
                  </option>
                ))}
              </Select>
              <Select
                value={slotForm.dayOfWeek}
                onChange={(e) => setSlotForm({ ...slotForm, dayOfWeek: e.target.value })}
              >
                {["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </Select>
              <Input
                type="number"
                min={1}
                max={10}
                placeholder="Period #"
                value={slotForm.periodNumber}
                onChange={(e) => setSlotForm({ ...slotForm, periodNumber: e.target.value })}
              />
              <Input
                type="time"
                value={slotForm.startTime}
                onChange={(e) => setSlotForm({ ...slotForm, startTime: e.target.value })}
              />
              <Input
                type="time"
                value={slotForm.endTime}
                onChange={(e) => setSlotForm({ ...slotForm, endTime: e.target.value })}
              />
              <Button type="submit">
                <Plus className="h-4 w-4" /> Assign Slot
              </Button>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Day / Period</th>
                    <th className="py-2 pr-4">Class</th>
                    <th className="py-2 pr-4">Subject</th>
                    <th className="py-2 pr-4">Teacher</th>
                    <th className="py-2 pr-4">Time</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {slots.map((sl) => (
                    <tr key={sl.id}>
                      <td className="py-2 pr-4 font-medium">
                        {sl.dayOfWeek} · P{sl.periodNumber}
                      </td>
                      <td className="py-2 pr-4">
                        {sl.section.classLevel.name}-{sl.section.name}
                      </td>
                      <td className="py-2 pr-4 font-semibold text-blue-700">{sl.subject.name}</td>
                      <td className="py-2 pr-4 text-slate-600">{sl.teacher.user.name}</td>
                      <td className="py-2 pr-4 text-xs text-slate-500">
                        {sl.startTime} – {sl.endTime}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => deleteSlot(sl.id)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {deleteTarget && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600 border border-red-100">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Delete Class &amp; Section</h3>
                  <p className="text-xs text-slate-500">
                    {deleteTarget.classLevel.name} - {deleteTarget.name} ({deleteTarget.academicYear.name})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {deleteTarget._count.students > 0 ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-800 space-y-2">
                <p className="font-bold">Deletion Blocked: Students Enrolled</p>
                <p>
                  This class currently has <strong>{deleteTarget._count.students} student(s)</strong>. To prevent accidental data loss, a class with active students cannot be deleted. Please promote or transfer the students first.
                </p>
                <div className="pt-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setDeleteTarget(null)}>
                    Close
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Deleting this empty section will permanently remove its timetable slots and attendance/homework links. This action is audit-logged.
                </div>

                {deleteError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                    {deleteError}
                  </div>
                )}

                <form onSubmit={confirmDeleteSection} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Type <span className="font-mono font-bold text-red-700">DELETE</span> to confirm *
                    </label>
                    <Input
                      required
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="Type DELETE"
                      className="font-mono uppercase"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Admin Account Password *
                    </label>
                    <Input
                      type="password"
                      required
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="Enter your login password"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      className="flex-1"
                      onClick={() => setDeleteTarget(null)}
                      disabled={deleteBusy}
                    >
                      Cancel
                    </Button>
                    <Button
                      type="submit"
                      className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                      disabled={deleteBusy}
                    >
                      {deleteBusy ? "Verifying..." : "Confirm Delete Class"}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
