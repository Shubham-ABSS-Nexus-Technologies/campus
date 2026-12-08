"use client";

import React, { useState } from "react";
import { Plus, CheckCircle2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

interface TermItem {
  id: string;
  name: string;
  academicYear: string;
  isPublished: boolean;
  schedules: Array<{
    id: string;
    className: string;
    subjectName: string;
    examDate: string;
    maxMarks: number;
  }>;
}

export function AdminExamsClient({
  initialTerms,
  years,
  classLevels,
  subjects,
}: {
  initialTerms: TermItem[];
  years: Array<{ id: string; name: string; isCurrent: boolean }>;
  classLevels: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
}) {
  const [terms, setTerms] = useState(initialTerms);
  const [msg, setMsg] = useState("");
  const currentYearId = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";

  const [termForm, setTermForm] = useState({
    academicYearId: currentYearId,
    name: "Term 2 (Annual)",
    startDate: "2027-02-15",
    endDate: "2027-03-10",
  });

  const [schedForm, setSchedForm] = useState({
    examTermId: terms[0]?.id ?? "",
    classLevelId: classLevels[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    examDate: "2026-09-15",
    theoryMaxMarks: "80",
    practicalMaxMarks: "20",
  });

  async function createTerm(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "TERM", ...termForm }),
    });
    if (res.ok) {
      setMsg("Exam term created.");
      window.location.reload();
    }
  }

  async function createSchedule(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "SCHEDULE", ...schedForm }),
    });
    if (res.ok) {
      setMsg("Exam schedule added.");
      window.location.reload();
    }
  }

  async function togglePublish(term: TermItem) {
    const res = await fetch("/api/exams", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ termId: term.id, isPublished: !term.isPublished }),
    });
    if (res.ok) {
      setTerms((prev) =>
        prev.map((t) => (t.id === term.id ? { ...t, isPublished: !t.isPublished } : t))
      );
    }
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-lg bg-blue-50 border border-blue-200 px-4 py-2 text-xs font-medium text-blue-800">
          {msg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Create Exam Term</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createTerm} className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Term Name"
                required
                value={termForm.name}
                onChange={(e) => setTermForm({ ...termForm, name: e.target.value })}
              />
              <Select value={termForm.academicYearId} onChange={(e) => setTermForm({ ...termForm, academicYearId: e.target.value })}>
                {years.map((y) => (
                  <option key={y.id} value={y.id}>{y.name}</option>
                ))}
              </Select>
              <Input type="date" value={termForm.startDate} onChange={(e) => setTermForm({ ...termForm, startDate: e.target.value })} />
              <Input type="date" value={termForm.endDate} onChange={(e) => setTermForm({ ...termForm, endDate: e.target.value })} />
              <Button type="submit" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> Create Exam Term
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Schedule Subject Exam</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={createSchedule} className="grid gap-3 sm:grid-cols-2">
              <Select value={schedForm.examTermId} onChange={(e) => setSchedForm({ ...schedForm, examTermId: e.target.value })}>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </Select>
              <Select value={schedForm.classLevelId} onChange={(e) => setSchedForm({ ...schedForm, classLevelId: e.target.value })}>
                {classLevels.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </Select>
              <Select value={schedForm.subjectId} onChange={(e) => setSchedForm({ ...schedForm, subjectId: e.target.value })}>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </Select>
              <Input type="date" value={schedForm.examDate} onChange={(e) => setSchedForm({ ...schedForm, examDate: e.target.value })} />
              <Button type="submit" className="sm:col-span-2">
                <Plus className="h-4 w-4" /> Add Exam Paper
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {terms.map((t) => (
        <Card key={t.id}>
          <CardHeader>
            <div>
              <CardTitle>{t.name} ({t.academicYear})</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={t.isPublished ? "success" : "warning"}>
                {t.isPublished ? "Published" : "Draft"}
              </Badge>
              <Button size="sm" variant="outline" onClick={() => togglePublish(t)}>
                <CheckCircle2 className="h-3.5 w-3.5" /> {t.isPublished ? "Unpublish" : "Publish Results"}
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              {t.schedules.map((sc) => (
                <div key={sc.id} className="rounded-lg border border-slate-200 px-3 py-2 text-xs">
                  <span className="font-semibold text-slate-900">{sc.className} · {sc.subjectName}</span>
                  <span className="ml-2 text-slate-500">{sc.examDate} ({sc.maxMarks}m)</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
