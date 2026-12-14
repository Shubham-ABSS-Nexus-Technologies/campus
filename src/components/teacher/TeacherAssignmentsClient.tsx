"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, FileCheck, FolderOpen, Plus, ExternalLink } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface HomeworkRow {
  id: string;
  title: string;
  description: string;
  sectionLabel: string;
  subjectName: string;
  dueDate: string;
  submissions: Array<{
    id: string;
    studentName: string;
    status: string;
    remarks: string | null;
  }>;
}

interface CourseRow {
  id: string;
  title: string;
  subjectName: string;
  lessons: Array<{ id: string; title: string; contentType: string; contentUrl: string | null }>;
}

export function TeacherAssignmentsClient({
  isCollege,
  initialTab = "homework",
  sections,
  subjects,
  initialHomeworks,
  courses,
}: {
  isCollege: boolean;
  initialTab?: string;
  sections: Array<{ id: string; label: string }>;
  subjects: Array<{ id: string; name: string }>;
  initialHomeworks: HomeworkRow[];
  courses: CourseRow[];
}) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [homeworks, setHomeworks] = useState(initialHomeworks);
  const [sectionId, setSectionId] = useState(sections[0]?.id ?? "");
  const [subjectId, setSubjectId] = useState(subjects[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10));
  const [msg, setMsg] = useState("");
  const [gradedIds, setGradedIds] = useState<string[]>([]);
  const [gradeNotes, setGradeNotes] = useState<Record<string, string>>({});

  const totalPendingSubmissions = homeworks.reduce(
    (sum, h) => sum + h.submissions.filter((s) => s.status === "SUBMITTED").length,
    0
  );

  const tabs = [
    { id: "homework", label: isCollege ? "Assignments" : "Homework", badge: homeworks.length || undefined },
    { id: "grading", label: "Submissions & Grading", badge: totalPendingSubmissions || undefined },
    { id: "drive", label: "Study Material (Drive)" },
  ];

  async function createHomework(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/communication/homework", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionId, subjectId, title, description, dueDate }),
    });
    if (res.ok) {
      const secLabel = sections.find((s) => s.id === sectionId)?.label ?? "Class";
      const subLabel = subjects.find((s) => s.id === subjectId)?.name ?? "Subject";
      setHomeworks((prev) => [
        {
          id: `hw-${Date.now()}`,
          title,
          description,
          sectionLabel: secLabel,
          subjectName: subLabel,
          dueDate,
          submissions: [],
        },
        ...prev,
      ]);
      setTitle("");
      setDescription("");
      setMsg(isCollege ? "Assignment published to students." : "Homework diary updated.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isCollege ? "Assignments & Study Material" : "Homework & Study Material"}
        </h1>
        <p className="text-sm text-slate-500">
          Create tasks, grade student submissions, and share PDF/video notes directly to Student Classroom.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {activeTab === "homework" && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5 text-red-600" />
                Active {isCollege ? "Assignments" : "Homework"}
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {homeworks.length > 0 ? (
                homeworks.map((h) => (
                  <div key={h.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900">{h.title}</span>
                      <div className="flex gap-1.5">
                        <Badge variant="outline">{h.sectionLabel}</Badge>
                        <Badge variant="default">{h.subjectName}</Badge>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{h.description}</p>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Due: {new Date(h.dueDate).toLocaleDateString("en-IN")} · {h.submissions.length} submission(s)
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-slate-500">No assignments posted yet.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-red-600" />
                {isCollege ? "Create Assignment" : "Assign Homework"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={createHomework} className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-slate-600">Class / Batch</label>
                  <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                    {sections.map((s) => (
                      <option key={s.id} value={s.id}>{s.label}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Subject</label>
                  <Select value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
                    {subjects.map((s) => (
                      <option key={s.id} value={s.id}>{s.name}</option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Title</label>
                  <Input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Topic / Exercise name" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Instructions</label>
                  <Input required value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Details & max marks..." />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-600">Due Date</label>
                  <Input type="date" required value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
                </div>
                <Button type="submit" className="w-full">Publish</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {activeTab === "grading" && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck className="h-5 w-5 text-red-600" />
              Submissions &amp; Grading Desk
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {homeworks.some((h) => h.submissions.length > 0) ? (
              homeworks.flatMap((h) =>
                h.submissions.map((sub) => {
                  const isGraded = sub.status === "GRADED" || gradedIds.includes(sub.id);
                  return (
                    <div key={sub.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 p-3.5 text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">{sub.studentName} — {h.title}</p>
                        <p className="text-xs text-slate-500">{h.subjectName} · {sub.remarks ?? "Submitted online"}</p>
                      </div>
                      {isGraded ? (
                        <Badge variant="success">GRADED</Badge>
                      ) : (
                        <div className="flex items-center gap-2">
                          <Input
                            className="h-8 w-44 text-xs"
                            placeholder="Marks / feedback..."
                            value={gradeNotes[sub.id] ?? ""}
                            onChange={(e) =>
                              setGradeNotes((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                          />
                          <Button
                            size="sm"
                            onClick={async () => {
                              const res = await fetch("/api/communication/homework", {
                                method: "PUT",
                                headers: { "Content-Type": "application/json" },
                                body: JSON.stringify({
                                  submissionId: sub.id,
                                  feedback: gradeNotes[sub.id] || "Graded",
                                  status: "GRADED",
                                }),
                              });
                              if (res.ok) {
                                setGradedIds((prev) => [...prev, sub.id]);
                                setMsg("Submission graded and saved.");
                              }
                            }}
                          >
                            Mark Graded
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })
              )
            ) : (
              <p className="text-sm text-slate-500">No student submissions waiting for review.</p>
            )}
          </CardContent>
        </Card>
      )}

      {activeTab === "drive" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-600">
              All chapters and PDFs here sync automatically with Student Classroom → Resources.
            </p>
            <Link
              href="/teacher/lms"
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
            >
              Open Full LMS Uploader <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {courses.length > 0 ? (
              courses.map((c) => (
                <Card key={c.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <FolderOpen className="h-4 w-4 text-red-600" />
                      {c.title}
                    </CardTitle>
                    <Badge variant="outline">{c.subjectName}</Badge>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {c.lessons.map((l) => (
                      <div key={l.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                        <span className="font-medium text-slate-800">{l.title}</span>
                        <Badge variant="outline">{l.contentType}</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card className="md:col-span-2">
                <CardContent className="p-6 text-sm text-slate-500">
                  No study materials uploaded yet. Click &ldquo;Open Full LMS Uploader&rdquo; to upload PDFs or video links.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
