"use client";

import React, { useState } from "react";
import Link from "next/link";
import { BookOpen, FileCheck, FolderOpen, Plus, ExternalLink, Paperclip, Pencil, Trash2, X } from "lucide-react";
import { StudentTabs } from "@/components/student/StudentTabs";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";
import { showTopToast } from "@/lib/toast";
import { ModalPortal } from "@/components/ui/ScreenModal";

interface HomeworkRow {
  id: string;
  title: string;
  description: string;
  sectionLabel: string;
  subjectName: string;
  dueDate: string;
  attachmentUrl: string | null;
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
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [gradedIds, setGradedIds] = useState<string[]>([]);
  const [gradeNotes, setGradeNotes] = useState<Record<string, string>>({});

  const [editingHw, setEditingHw] = useState<HomeworkRow | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editAttachmentUrl, setEditAttachmentUrl] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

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
    const res = await fetch("/api/communication/homework", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId,
        subjectId,
        title,
        description,
        dueDate,
        attachmentUrl: attachmentUrl || undefined,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      const secLabel = sections.find((s) => s.id === sectionId)?.label ?? "Class";
      const subLabel = subjects.find((s) => s.id === subjectId)?.name ?? "Subject";
      setHomeworks((prev) => [
        {
          id: data.homework?.id ?? `hw-${Date.now()}`,
          title,
          description,
          sectionLabel: secLabel,
          subjectName: subLabel,
          dueDate,
          attachmentUrl: attachmentUrl || null,
          submissions: [],
        },
        ...prev,
      ]);
      setTitle("");
      setDescription("");
      setAttachmentUrl("");
      showTopToast("success", isCollege ? "Assignment published to students." : "Homework diary updated.");
    } else {
      showTopToast("error", "Failed to publish assignment.");
    }
  }

  function startEditHomework(h: HomeworkRow) {
    setEditingHw(h);
    setEditTitle(h.title);
    setEditDesc(h.description);
    setEditDueDate(h.dueDate.slice(0, 10));
    setEditAttachmentUrl(h.attachmentUrl ?? "");
  }

  async function saveHomeworkEdit() {
    if (!editingHw) return;
    setSavingEdit(true);
    try {
      const res = await fetch("/api/communication/homework", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EDIT_HOMEWORK",
          homeworkId: editingHw.id,
          title: editTitle,
          description: editDesc,
          dueDate: editDueDate,
          attachmentUrl: editAttachmentUrl,
        }),
      });
      if (res.ok) {
        setHomeworks((prev) =>
          prev.map((item) =>
            item.id === editingHw.id
              ? {
                  ...item,
                  title: editTitle,
                  description: editDesc,
                  dueDate: editDueDate,
                  attachmentUrl: editAttachmentUrl || null,
                }
              : item
          )
        );
        showTopToast("success", "Homework updated.");
        setEditingHw(null);
      } else {
        showTopToast("error", "Failed to update homework.");
      }
    } finally {
      setSavingEdit(false);
    }
  }

  async function deleteHomework(id: string) {
    const res = await fetch(`/api/communication/homework?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setHomeworks((prev) => prev.filter((item) => item.id !== id));
      showTopToast("success", "Homework deleted.");
    } else {
      showTopToast("error", "Failed to delete homework.");
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isCollege ? "Assignments & Study Material" : "Homework & Study Material"}
        </h1>
        <p className="text-sm text-slate-500">
          Create tasks with PDF/image attachments, edit or remove posts, grade student submissions, and share study notes.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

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
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline">{h.sectionLabel}</Badge>
                        <Badge variant="default">{h.subjectName}</Badge>
                        <button
                          type="button"
                          onClick={() => startEditHomework(h)}
                          className="rounded border border-slate-200 bg-white p-1 text-slate-600 hover:bg-slate-100 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteHomework(h.id)}
                          className="rounded border border-red-200 bg-white p-1 text-red-600 hover:bg-red-50 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{h.description}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                      <span>Due: {new Date(h.dueDate).toLocaleDateString("en-IN")} · {h.submissions.length} submission(s)</span>
                      {h.attachmentUrl && (
                        <a
                          href={h.attachmentUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 font-semibold text-red-600 hover:underline"
                        >
                          <Paperclip className="h-3 w-3" /> View Attachment
                        </a>
                      )}
                    </div>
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
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-slate-600 block">Worksheet / PDF Attachment (Optional)</label>
                  <div className="flex flex-wrap items-center gap-2">
                    <FileUploadButton
                      label={attachmentUrl ? "Change File" : "Attach PDF / Image"}
                      accept=".pdf,.png,.jpg,.jpeg,.docx"
                      onUploaded={(url) => setAttachmentUrl(url)}
                    />
                    {attachmentUrl && (
                      <button
                        type="button"
                        onClick={() => setAttachmentUrl("")}
                        className="text-[11px] font-semibold text-red-600 hover:underline cursor-pointer"
                      >
                        Remove File
                      </button>
                    )}
                  </div>
                  {attachmentUrl && (
                    <p className="truncate text-[11px] text-emerald-700">Attached: {attachmentUrl}</p>
                  )}
                </div>
                <Button type="submit" className="w-full">Publish</Button>
              </form>
            </CardContent>
          </Card>
        </div>
      )}

      {editingHw && (
        <ModalPortal>
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/55 p-4 overflow-y-auto">
          <div className="my-auto w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="text-base font-bold text-slate-900">Edit Homework</h3>
              <button
                type="button"
                onClick={() => setEditingHw(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Title</label>
              <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Instructions</label>
              <Input value={editDesc} onChange={(e) => setEditDesc(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Due Date</label>
              <Input type="date" value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} />
            </div>
            <div className="flex items-center gap-2">
              <FileUploadButton
                label={editAttachmentUrl ? "Replace Attachment" : "Add Attachment"}
                accept=".pdf,.png,.jpg,.jpeg,.docx"
                onUploaded={(url) => setEditAttachmentUrl(url)}
              />
              {editAttachmentUrl && (
                <button
                  type="button"
                  onClick={() => setEditAttachmentUrl("")}
                  className="text-xs text-red-600 hover:underline cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button size="sm" variant="outline" onClick={() => setEditingHw(null)}>Cancel</Button>
              <Button size="sm" disabled={savingEdit} onClick={saveHomeworkEdit}>
                {savingEdit ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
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
                                showTopToast("success", "Submission graded and saved.");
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
                    {c.lessons.length > 0 ? (
                      c.lessons.map((l) => (
                        <div key={l.id} className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 text-xs">
                          <span className="font-medium text-slate-800">{l.title}</span>
                          <Badge variant="outline">{l.contentType}</Badge>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-slate-500">No files uploaded yet.</p>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card>
                <CardContent className="p-6 text-sm text-slate-500">
                  No LMS drive folders created yet.
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
