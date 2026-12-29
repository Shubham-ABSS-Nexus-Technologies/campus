"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Plus, CheckCircle2, Trash2, Globe, Lock } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { showTopToast } from "@/lib/toast";

interface QuizRow {
  id: string;
  title: string;
  classLabel: string;
  subjectLabel: string;
  durationMinutes: number;
  totalMarks: number;
  isPublished: boolean;
  proctoringEnabled: boolean;
  questions: Array<{
    id: string;
    type: string;
    prompt: string;
    options: string[];
    correctOptionIndex: number | null;
    marks: number;
  }>;
  attempts: Array<{
    id: string;
    studentName: string;
    autoScore: number;
    manualScore: number;
    totalScore: number;
    integrityScore: number;
    status: string;
  }>;
}

export function TeacherQuizzesClient({
  classLevels,
  subjects,
  quizzes,
}: {
  classLevels: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
  quizzes: QuizRow[];
}) {
  const router = useRouter();
  const [selectedQuizId, setSelectedQuizId] = useState(quizzes[0]?.id ?? "");
  const [creating, setCreating] = useState(false);
  const [addingQ, setAddingQ] = useState(false);

  const [examForm, setExamForm] = useState({
    classLevelId: classLevels[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    title: "",
    durationMinutes: "20",
    totalMarks: "20",
    proctoringEnabled: true,
    isPublished: true,
  });

  const [qForm, setQForm] = useState({
    type: "MCQ",
    prompt: "",
    opt0: "",
    opt1: "",
    opt2: "",
    opt3: "",
    correctOptionIndex: "0",
    marks: "2",
  });

  const activeQuiz = quizzes.find((q) => q.id === selectedQuizId) ?? quizzes[0] ?? null;

  async function createQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!examForm.classLevelId || !examForm.subjectId || !examForm.title.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/online-exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "CREATE_EXAM", ...examForm }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showTopToast("error", data.error ?? "Failed to create quiz.");
        return;
      }
      showTopToast("success", data.message ?? "Quiz created.");
      setExamForm((prev) => ({ ...prev, title: "" }));
      if (data.exam?.id) setSelectedQuizId(data.exam.id);
      router.refresh();
    } finally {
      setCreating(false);
    }
  }

  async function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    if (!activeQuiz || !qForm.prompt.trim()) return;
    setAddingQ(true);
    try {
      const res = await fetch("/api/online-exams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ADD_QUESTION",
          examId: activeQuiz.id,
          type: qForm.type,
          prompt: qForm.prompt.trim(),
          options:
            qForm.type === "MCQ"
              ? [qForm.opt0.trim(), qForm.opt1.trim(), qForm.opt2.trim(), qForm.opt3.trim()]
              : [],
          correctOptionIndex: qForm.type === "MCQ" ? Number(qForm.correctOptionIndex) : null,
          marks: Number(qForm.marks) || 1,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showTopToast("error", data.error ?? "Failed to add question.");
        return;
      }
      showTopToast("success", "Question added to quiz.");
      setQForm((prev) => ({ ...prev, prompt: "", opt0: "", opt1: "", opt2: "", opt3: "" }));
      router.refresh();
    } finally {
      setAddingQ(false);
    }
  }

  async function togglePublish(quizId: string) {
    const res = await fetch("/api/online-exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_PUBLISH", examId: quizId }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      showTopToast("success", data.message ?? "Quiz visibility updated.");
      router.refresh();
    }
  }

  async function deleteQuiz(quizId: string) {
    const res = await fetch(`/api/online-exams?id=${encodeURIComponent(quizId)}`, {
      method: "DELETE",
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      showTopToast("success", data.message ?? "Quiz deleted.");
      router.refresh();
    } else {
      showTopToast("error", data.error ?? "Failed to delete quiz.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Online CBT Quizzes &amp; Assessments</h1>
        <p className="text-sm text-slate-500">
          Create timed MCQ or descriptive quizzes, add questions, toggle publish state, and review student scores.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-red-600" />
              Create New Quiz
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={createQuiz} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Class / Batch</label>
                <Select
                  value={examForm.classLevelId}
                  onChange={(e) => setExamForm({ ...examForm, classLevelId: e.target.value })}
                >
                  {classLevels.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Subject</label>
                <Select
                  value={examForm.subjectId}
                  onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Quiz Title</label>
                <Input
                  required
                  placeholder="e.g. Chapter 4 Algebra Unit Test"
                  value={examForm.title}
                  onChange={(e) => setExamForm({ ...examForm, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Duration (mins)</label>
                  <Input
                    type="number"
                    min={5}
                    value={examForm.durationMinutes}
                    onChange={(e) => setExamForm({ ...examForm, durationMinutes: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Total Marks</label>
                  <Input
                    type="number"
                    min={1}
                    value={examForm.totalMarks}
                    onChange={(e) => setExamForm({ ...examForm, totalMarks: e.target.value })}
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={examForm.proctoringEnabled}
                  onChange={(e) => setExamForm({ ...examForm, proctoringEnabled: e.target.checked })}
                />
                Enable Anti-Tab Switch Proctoring
              </label>
              <Button type="submit" disabled={creating} className="w-full">
                <Plus className="h-4 w-4" /> {creating ? "Creating..." : "Create Quiz"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-red-600" />
              Manage Quizzes ({quizzes.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {quizzes.length === 0 ? (
              <p className="py-6 text-sm text-slate-500">No online quizzes created yet. Create your first quiz on the left.</p>
            ) : (
              quizzes.map((q) => {
                const isSelected = activeQuiz?.id === q.id;
                return (
                  <div
                    key={q.id}
                    onClick={() => setSelectedQuizId(q.id)}
                    className={`rounded-xl border p-3.5 transition-colors cursor-pointer ${
                      isSelected ? "border-red-500 bg-red-50/30" : "border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{q.title}</p>
                        <p className="text-xs text-slate-500">
                          {q.classLabel} · {q.subjectLabel} · {q.durationMinutes} mins · {q.totalMarks} marks ·{" "}
                          {q.questions.length} Qs · {q.attempts.length} attempts
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                        <Badge variant={q.isPublished ? "success" : "warning"}>
                          {q.isPublished ? "PUBLISHED" : "DRAFT"}
                        </Badge>
                        <Button size="sm" variant="outline" onClick={() => togglePublish(q.id)}>
                          {q.isPublished ? <Lock className="h-3.5 w-3.5" /> : <Globe className="h-3.5 w-3.5" />}
                          {q.isPublished ? "Unpublish" : "Publish"}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="border-red-200 text-red-600 hover:bg-red-50"
                          onClick={() => deleteQuiz(q.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {activeQuiz && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Add Question to &ldquo;{activeQuiz.title}&rdquo;
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={addQuestion} className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Type</label>
                    <Select value={qForm.type} onChange={(e) => setQForm({ ...qForm, type: e.target.value })}>
                      <option value="MCQ">MCQ (Auto-Graded)</option>
                      <option value="SUBJECTIVE">Short Answer (Manual)</option>
                    </Select>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-600">Marks</label>
                    <Input
                      type="number"
                      min={1}
                      value={qForm.marks}
                      onChange={(e) => setQForm({ ...qForm, marks: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Question Prompt</label>
                  <Input
                    required
                    placeholder="Enter question..."
                    value={qForm.prompt}
                    onChange={(e) => setQForm({ ...qForm, prompt: e.target.value })}
                  />
                </div>
                {qForm.type === "MCQ" && (
                  <div className="grid grid-cols-2 gap-2">
                    <Input required placeholder="Option A" value={qForm.opt0} onChange={(e) => setQForm({ ...qForm, opt0: e.target.value })} />
                    <Input required placeholder="Option B" value={qForm.opt1} onChange={(e) => setQForm({ ...qForm, opt1: e.target.value })} />
                    <Input required placeholder="Option C" value={qForm.opt2} onChange={(e) => setQForm({ ...qForm, opt2: e.target.value })} />
                    <Input required placeholder="Option D" value={qForm.opt3} onChange={(e) => setQForm({ ...qForm, opt3: e.target.value })} />
                    <div className="col-span-2">
                      <label className="text-xs font-semibold text-slate-600">Correct Option</label>
                      <Select
                        value={qForm.correctOptionIndex}
                        onChange={(e) => setQForm({ ...qForm, correctOptionIndex: e.target.value })}
                      >
                        <option value="0">Option A</option>
                        <option value="1">Option B</option>
                        <option value="2">Option C</option>
                        <option value="3">Option D</option>
                      </Select>
                    </div>
                  </div>
                )}
                <Button type="submit" disabled={addingQ} className="w-full">
                  <Plus className="h-4 w-4" /> {addingQ ? "Adding..." : "Add Question"}
                </Button>
              </form>

              {activeQuiz.questions.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-slate-100 pt-3">
                  <p className="text-xs font-bold text-slate-600">Added Questions ({activeQuiz.questions.length})</p>
                  {activeQuiz.questions.map((q, idx) => (
                    <div key={q.id} className="rounded-lg bg-slate-50 p-2.5 text-xs">
                      <p className="font-semibold text-slate-900">
                        Q{idx + 1}. {q.prompt} <span className="text-slate-400">({q.marks}m · {q.type})</span>
                      </p>
                      {q.options.length > 0 && (
                        <p className="mt-1 text-slate-600">
                          {q.options.map((o, i) => (
                            <span key={i} className={`mr-2 ${q.correctOptionIndex === i ? "font-bold text-emerald-700" : ""}`}>
                              {String.fromCharCode(65 + i)}) {o}
                            </span>
                          ))}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Student Attempts &amp; Scores ({activeQuiz.attempts.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-slate-100">
              {activeQuiz.attempts.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">No students have attempted this quiz yet.</p>
              ) : (
                activeQuiz.attempts.map((a) => (
                  <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                    <div>
                      <p className="font-semibold text-slate-900">{a.studentName}</p>
                      <p className="text-xs text-slate-500">
                        Integrity: {a.integrityScore}% · Status: {a.status}
                      </p>
                    </div>
                    <Badge variant="success" className="inline-flex items-center gap-1">
                      <CheckCircle2 className="h-3 w-3" /> {a.totalScore} / {activeQuiz.totalMarks}
                    </Badge>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
