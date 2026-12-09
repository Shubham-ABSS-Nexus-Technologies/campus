"use client";

import React, { useState } from "react";
import { BookOpen, Plus, ShieldCheck, Video } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";

interface CourseItem {
  id: string;
  title: string;
  description: string;
  chapters: Array<{
    id: string;
    title: string;
    lessons: Array<{
      id: string;
      title: string;
      contentType: string;
      contentUrl: string | null;
      completions: number;
    }>;
  }>;
}

interface ExamItem {
  id: string;
  title: string;
  durationMinutes: number;
  totalMarks: number;
  questionCount: number;
  attempts: Array<{
    id: string;
    studentName: string;
    autoScore: number;
    manualScore: number;
    totalScore: number;
    integrityScore: number;
    status: string;
    proctorEvents: string[];
  }>;
}

export function TeacherLmsClient({
  classLevels,
  subjects,
  courses,
  exams,
}: {
  classLevels: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
  courses: CourseItem[];
  exams: ExamItem[];
}) {
  const [tab, setTab] = useState<"lms" | "exams">("lms");
  const [courseForm, setCourseForm] = useState({
    classLevelId: classLevels[12]?.id ?? classLevels[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    title: "",
    description: "",
  });
  const [chapterTitle, setChapterTitle] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id ?? "");
  const [lessonForm, setLessonForm] = useState({
    chapterId: courses[0]?.chapters[0]?.id ?? "",
    title: "",
    contentType: "PDF",
    contentUrl: "",
  });

  const [examForm, setExamForm] = useState({
    classLevelId: classLevels[12]?.id ?? classLevels[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    title: "",
    durationMinutes: "30",
    totalMarks: "20",
  });
  const [qForm, setQForm] = useState({
    examId: exams[0]?.id ?? "",
    type: "MCQ",
    prompt: "",
    opt0: "",
    opt1: "",
    opt2: "",
    opt3: "",
    correctOptionIndex: "0",
    marks: "2",
  });

  async function createCourse(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/lms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_COURSE", ...courseForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function createChapter(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/lms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_CHAPTER", courseId: selectedCourseId, title: chapterTitle }),
    });
    if (res.ok) window.location.reload();
  }

  async function createLesson(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/lms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_LESSON", ...lessonForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function createExam(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/online-exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_EXAM", ...examForm }),
    });
    if (res.ok) window.location.reload();
  }

  async function addQuestion(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/online-exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD_QUESTION",
        examId: qForm.examId,
        type: qForm.type,
        prompt: qForm.prompt,
        options: qForm.type === "MCQ" ? [qForm.opt0, qForm.opt1, qForm.opt2, qForm.opt3] : [],
        correctOptionIndex: qForm.type === "MCQ" ? Number(qForm.correctOptionIndex) : null,
        marks: Number(qForm.marks),
      }),
    });
    if (res.ok) window.location.reload();
  }

  async function gradeManual(attemptId: string, manualScore: number) {
    const res = await fetch("/api/online-exams", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "GRADE_MANUAL", attemptId, manualScore }),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex gap-2 border-b border-slate-200 pb-3">
        <Button size="sm" variant={tab === "lms" ? "default" : "outline"} onClick={() => setTab("lms")}>
          <BookOpen className="h-4 w-4" /> LMS Courses &amp; Lessons ({courses.length})
        </Button>
        <Button size="sm" variant={tab === "exams" ? "default" : "outline"} onClick={() => setTab("exams")}>
          <ShieldCheck className="h-4 w-4" /> Online Exams &amp; Proctoring ({exams.length})
        </Button>
      </div>

      {tab === "lms" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle>1. New Course</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={createCourse} className="space-y-2.5">
                  <Select value={courseForm.classLevelId} onChange={(e) => setCourseForm({ ...courseForm, classLevelId: e.target.value })}>
                    {classLevels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                  <Select value={courseForm.subjectId} onChange={(e) => setCourseForm({ ...courseForm, subjectId: e.target.value })}>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                  <Input placeholder="Course Title" required value={courseForm.title} onChange={(e) => setCourseForm({ ...courseForm, title: e.target.value })} />
                  <Button type="submit" className="w-full"><Plus className="h-4 w-4" /> Create Course</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>2. Add Chapter</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={createChapter} className="space-y-2.5">
                  <Select value={selectedCourseId} onChange={(e) => setSelectedCourseId(e.target.value)}>
                    {courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </Select>
                  <Input placeholder="Chapter Title" required value={chapterTitle} onChange={(e) => setChapterTitle(e.target.value)} />
                  <Button type="submit" className="w-full"><Plus className="h-4 w-4" /> Add Chapter</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>3. Upload Lesson</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={createLesson} className="space-y-2.5">
                  <Select value={lessonForm.chapterId} onChange={(e) => setLessonForm({ ...lessonForm, chapterId: e.target.value })}>
                    {courses.flatMap((c) => c.chapters.map((ch) => (
                      <option key={ch.id} value={ch.id}>{c.title} → {ch.title}</option>
                    )))}
                  </Select>
                  <Input placeholder="Lesson Title" required value={lessonForm.title} onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })} />
                  <div className="flex gap-2">
                    <Select value={lessonForm.contentType} onChange={(e) => setLessonForm({ ...lessonForm, contentType: e.target.value })}>
                      <option value="PDF">PDF Notes</option>
                      <option value="VIDEO">Video</option>
                      <option value="LINK">External Link</option>
                    </Select>
                    <FileUploadButton label="Upload" onUploaded={(url) => setLessonForm({ ...lessonForm, contentUrl: url })} />
                  </div>
                  <Input placeholder="File / Video URL" value={lessonForm.contentUrl} onChange={(e) => setLessonForm({ ...lessonForm, contentUrl: e.target.value })} />
                  <Button type="submit" className="w-full">Save Lesson</Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {courses.map((c) => (
            <Card key={c.id}>
              <CardHeader><CardTitle>{c.title}</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {c.chapters.map((ch) => (
                  <div key={ch.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                    <p className="font-semibold text-sm text-slate-900">{ch.title}</p>
                    {ch.lessons.map((l) => (
                      <div key={l.id} className="flex items-center justify-between text-xs pl-2 border-l-2 border-blue-500">
                        <span className="flex items-center gap-1.5">
                          <Video className="h-3.5 w-3.5 text-blue-600" />
                          {l.title} ({l.contentType})
                        </span>
                        <Badge variant="success">{l.completions} completed</Badge>
                      </div>
                    ))}
                  </div>
                ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {tab === "exams" && (
        <div className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Card>
              <CardHeader><CardTitle>Create Proctored Online Exam</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={createExam} className="grid gap-2.5 sm:grid-cols-2">
                  <Select value={examForm.classLevelId} onChange={(e) => setExamForm({ ...examForm, classLevelId: e.target.value })}>
                    {classLevels.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                  <Select value={examForm.subjectId} onChange={(e) => setExamForm({ ...examForm, subjectId: e.target.value })}>
                    {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </Select>
                  <Input className="sm:col-span-2" placeholder="Exam Title" required value={examForm.title} onChange={(e) => setExamForm({ ...examForm, title: e.target.value })} />
                  <Input type="number" placeholder="Duration (mins)" value={examForm.durationMinutes} onChange={(e) => setExamForm({ ...examForm, durationMinutes: e.target.value })} />
                  <Input type="number" placeholder="Total Marks" value={examForm.totalMarks} onChange={(e) => setExamForm({ ...examForm, totalMarks: e.target.value })} />
                  <Button type="submit" className="sm:col-span-2">Create Exam</Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle>Add Question (MCQ / Subjective)</CardTitle></CardHeader>
              <CardContent>
                <form onSubmit={addQuestion} className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Select value={qForm.examId} onChange={(e) => setQForm({ ...qForm, examId: e.target.value })}>
                      {exams.map((ex) => <option key={ex.id} value={ex.id}>{ex.title}</option>)}
                    </Select>
                    <Select value={qForm.type} onChange={(e) => setQForm({ ...qForm, type: e.target.value })}>
                      <option value="MCQ">MCQ (Auto-graded)</option>
                      <option value="SUBJECTIVE">Subjective (Manual)</option>
                    </Select>
                  </div>
                  <Input placeholder="Question Prompt" required value={qForm.prompt} onChange={(e) => setQForm({ ...qForm, prompt: e.target.value })} />
                  {qForm.type === "MCQ" && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <Input placeholder="Option A" required value={qForm.opt0} onChange={(e) => setQForm({ ...qForm, opt0: e.target.value })} />
                      <Input placeholder="Option B" required value={qForm.opt1} onChange={(e) => setQForm({ ...qForm, opt1: e.target.value })} />
                      <Input placeholder="Option C" required value={qForm.opt2} onChange={(e) => setQForm({ ...qForm, opt2: e.target.value })} />
                      <Input placeholder="Option D" required value={qForm.opt3} onChange={(e) => setQForm({ ...qForm, opt3: e.target.value })} />
                      <Select value={qForm.correctOptionIndex} onChange={(e) => setQForm({ ...qForm, correctOptionIndex: e.target.value })}>
                        <option value="0">Correct: A</option>
                        <option value="1">Correct: B</option>
                        <option value="2">Correct: C</option>
                        <option value="3">Correct: D</option>
                      </Select>
                      <Input type="number" placeholder="Marks" value={qForm.marks} onChange={(e) => setQForm({ ...qForm, marks: e.target.value })} />
                    </div>
                  )}
                  <Button type="submit" className="w-full">Add Question</Button>
                </form>
              </CardContent>
            </Card>
          </div>

          {/* Proctor Review Desk */}
          {exams.map((ex) => (
            <Card key={ex.id}>
              <CardHeader>
                <CardTitle>{ex.title} ({ex.questionCount} Qs · {ex.durationMinutes}m)</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100 text-sm">
                {ex.attempts.length === 0 ? (
                  <p className="text-xs text-slate-500">No student attempts yet.</p>
                ) : (
                  ex.attempts.map((a) => (
                    <div key={a.id} className="py-3 flex flex-wrap justify-between items-center gap-2">
                      <div>
                        <p className="font-semibold text-slate-900">{a.studentName}</p>
                        <p className="text-xs text-slate-500">
                          Score: {a.totalScore}/{ex.totalMarks} · Integrity:{" "}
                          <strong className={a.integrityScore < 75 ? "text-red-600" : "text-emerald-700"}>
                            {a.integrityScore}%
                          </strong>
                        </p>
                        {a.proctorEvents.length > 0 && (
                          <p className="text-[11px] text-amber-700">Logs: {a.proctorEvents.slice(0, 3).join(" | ")}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={a.status === "GRADED" ? "success" : "warning"}>{a.status}</Badge>
                        {a.status === "SUBMITTED" && (
                          <Button size="sm" variant="outline" onClick={() => gradeManual(a.id, 5)}>
                            +5 Manual Marks
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
