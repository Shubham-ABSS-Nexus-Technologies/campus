"use client";

import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import type { QuestionPaperOutput } from "@/lib/ai/provider";

export function TeacherAiToolsClient({
  classNames,
  subjectNames,
  students,
}: {
  classNames: string[];
  subjectNames: string[];
  students: Array<{ name: string; className: string }>;
}) {
  const [qpForm, setQpForm] = useState({
    className: classNames[12] ?? classNames[0] ?? "Class 10",
    subject: subjectNames[0] ?? "Mathematics",
    chapter: "Quadratic Equations",
    difficulty: "MEDIUM",
    totalMarks: "20",
  });
  const [qpResult, setQpResult] = useState<QuestionPaperOutput | null>(null);
  const [qpLoading, setQpLoading] = useState(false);

  const [remForm, setRemForm] = useState({
    studentName: students[0]?.name ?? "Riya Kapoor",
    className: students[0]?.className ?? "Class 10-A",
    attendancePct: "94",
    overallPct: "88",
    strengths: "analytical problem solving and lab teamwork",
  });
  const [remResult, setRemResult] = useState<{ remark: string; actionPlan: string; provider: string } | null>(null);
  const [remLoading, setRemLoading] = useState(false);

  async function generatePaper(e: React.FormEvent) {
    e.preventDefault();
    setQpLoading(true);
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feature: "QUESTION_PAPER",
        payload: { ...qpForm, totalMarks: Number(qpForm.totalMarks) },
      }),
    });
    const data = await res.json();
    setQpLoading(false);
    if (res.ok) setQpResult(data.result);
  }

  async function generateRemark(e: React.FormEvent) {
    e.preventDefault();
    setRemLoading(true);
    const res = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feature: "STUDENT_REMARKS",
        payload: {
          ...remForm,
          attendancePct: Number(remForm.attendancePct),
          overallPct: Number(remForm.overallPct),
        },
      }),
    });
    const data = await res.json();
    setRemLoading(false);
    if (res.ok) setRemResult(data.result);
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* AI Question Paper Generator */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-blue-600" />
            AI Question Paper Generator
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={generatePaper} className="grid gap-3 sm:grid-cols-2">
            <Select value={qpForm.className} onChange={(e) => setQpForm({ ...qpForm, className: e.target.value })}>
              {classNames.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
            <Select value={qpForm.subject} onChange={(e) => setQpForm({ ...qpForm, subject: e.target.value })}>
              {subjectNames.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Input placeholder="Chapter / Topic" required value={qpForm.chapter} onChange={(e) => setQpForm({ ...qpForm, chapter: e.target.value })} />
            <Select value={qpForm.difficulty} onChange={(e) => setQpForm({ ...qpForm, difficulty: e.target.value })}>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </Select>
            <Button type="submit" className="sm:col-span-2" disabled={qpLoading}>
              <Sparkles className="h-4 w-4" /> {qpLoading ? "Generating..." : "Generate Question Paper"}
            </Button>
          </form>

          {qpResult && (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900">{qpResult.title}</h4>
                <Badge variant="outline">{qpResult.provider}</Badge>
              </div>
              {qpResult.sections.map((sec, i) => (
                <div key={i} className="space-y-1">
                  <p className="font-semibold text-blue-800">{sec.name}</p>
                  {sec.questions.map((q) => (
                    <p key={q.qNo} className="text-slate-700">
                      Q{q.qNo}. {q.text} <span className="text-slate-400">[{q.marks}m · {q.bloomLevel}]</span>
                    </p>
                  ))}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* AI Student Performance Remarks */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-indigo-600" />
            AI Student Performance Remarks
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={generateRemark} className="grid gap-3 sm:grid-cols-2">
            <Select
              value={remForm.studentName}
              onChange={(e) => {
                const st = students.find((x) => x.name === e.target.value);
                setRemForm({ ...remForm, studentName: e.target.value, className: st?.className ?? remForm.className });
              }}
            >
              {students.map((s) => <option key={s.name} value={s.name}>{s.name} ({s.className})</option>)}
            </Select>
            <Input type="number" placeholder="Overall %" value={remForm.overallPct} onChange={(e) => setRemForm({ ...remForm, overallPct: e.target.value })} />
            <Input className="sm:col-span-2" placeholder="Observed Strengths" value={remForm.strengths} onChange={(e) => setRemForm({ ...remForm, strengths: e.target.value })} />
            <Button type="submit" className="sm:col-span-2" disabled={remLoading}>
              <Sparkles className="h-4 w-4" /> {remLoading ? "Generating..." : "Generate Holistic Remark"}
            </Button>
          </form>

          {remResult && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/50 p-4 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold text-indigo-900">Generated NEP 2020 Remark</span>
                <Badge variant="outline">{remResult.provider}</Badge>
              </div>
              <p className="text-slate-800">{remResult.remark}</p>
              <p className="text-slate-600"><strong>Next Step:</strong> {remResult.actionPlan}</p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
