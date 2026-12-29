"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, FileText, MessageSquareQuote, Paperclip, Search } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";
import { showTopToast } from "@/lib/toast";
import { useDebounce } from "@/hooks/useDebounce";

export interface StudentHomeworkRow {
  id: string;
  title: string;
  description: string;
  subjectName: string;
  dueDate: string;
  teacherAttachmentUrl?: string | null;
  submitted: boolean;
  submissionStatus?: string;
  submissionAttachmentUrl?: string | null;
  submissionNote?: string | null;
  teacherFeedback?: string | null;
}

export function StudentHomeworkClient({
  isCollege,
  initialHomeworks,
}: {
  isCollege: boolean;
  initialHomeworks: StudentHomeworkRow[];
}) {
  const [hwList, setHwList] = useState(initialHomeworks);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounce(search, 200);
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "SUBMITTED">("ALL");
  const [hwNotes, setHwNotes] = useState<Record<string, string>>({});
  const [hwFiles, setHwFiles] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);

  const pendingCount = hwList.filter((h) => !h.submitted).length;
  const submittedCount = hwList.filter((h) => h.submitted).length;

  const filtered = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return hwList.filter((h) => {
      if (statusFilter === "PENDING" && h.submitted) return false;
      if (statusFilter === "SUBMITTED" && !h.submitted) return false;
      if (!q) return true;
      return `${h.title} ${h.description} ${h.subjectName}`.toLowerCase().includes(q);
    });
  }, [hwList, debouncedSearch, statusFilter]);

  async function submitHomework(homeworkId: string) {
    setSubmittingId(homeworkId);
    try {
      const note = hwNotes[homeworkId] || "Submitted online";
      const fileUrl = hwFiles[homeworkId] || undefined;
      const res = await fetch("/api/communication/homework", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homeworkId,
          content: note,
          attachmentUrl: fileUrl,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        showTopToast("error", d.error ?? "Failed to submit homework.");
        return;
      }
      setHwList((prev) =>
        prev.map((item) =>
          item.id === homeworkId
            ? {
                ...item,
                submitted: true,
                submissionStatus: "SUBMITTED",
                submissionNote: note,
                submissionAttachmentUrl: fileUrl ?? item.submissionAttachmentUrl,
              }
            : item
        )
      );
      showTopToast("success", "Assignment submitted successfully!");
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          {isCollege ? "Assignments & Coursework" : "Homework & Assignments"}
        </h1>
        <p className="text-sm text-slate-500">
          Download teacher worksheets, attach solution PDFs or photos, and view teacher grading feedback.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Assigned</p>
              <p className="text-2xl font-bold text-slate-900">{hwList.length}</p>
            </div>
            <FileText className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Pending Submission</p>
              <p className="text-2xl font-bold text-amber-700">{pendingCount}</p>
            </div>
            <Clock className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Submitted</p>
              <p className="text-2xl font-bold text-emerald-700">{submittedCount}</p>
            </div>
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Assigned Tasks ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search subject or title..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-full sm:w-52"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | "PENDING" | "SUBMITTED")}
              className="w-36"
            >
              <option value="ALL">All Tasks</option>
              <option value="PENDING">Pending ({pendingCount})</option>
              <option value="SUBMITTED">Submitted ({submittedCount})</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {filtered.length > 0 ? (
            filtered.map((hw) => (
              <div key={hw.id} className="rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-red-600" />
                    <span className="text-sm font-semibold text-slate-900">{hw.title}</span>
                    <Badge variant="outline">{hw.subjectName}</Badge>
                  </div>
                  <Badge variant={hw.submitted ? "success" : "warning"}>
                    {hw.submissionStatus ?? (hw.submitted ? "SUBMITTED" : "PENDING")}
                  </Badge>
                </div>
                <p className="text-xs text-slate-600">{hw.description}</p>

                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                  <span>
                    Due: {new Date(hw.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                  </span>
                  {hw.teacherAttachmentUrl && (
                    <a
                      href={hw.teacherAttachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Paperclip className="h-3 w-3" /> Teacher Worksheet <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {hw.submissionAttachmentUrl && (
                    <a
                      href={hw.submissionAttachmentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 hover:bg-emerald-100"
                    >
                      My Submitted File <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>

                {hw.teacherFeedback && (
                  <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-900">
                    <MessageSquareQuote className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                    <div>
                      <span className="font-semibold">Teacher Feedback: </span>
                      <span>{hw.teacherFeedback}</span>
                    </div>
                  </div>
                )}

                {!hw.submitted && (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <Input
                      className="h-8 flex-1 min-w-[180px] text-xs"
                      placeholder="Add submission note (optional)..."
                      value={hwNotes[hw.id] ?? ""}
                      onChange={(e) => setHwNotes((prev) => ({ ...prev, [hw.id]: e.target.value }))}
                    />
                    <FileUploadButton
                      label={hwFiles[hw.id] ? "File Attached ✓" : "Upload File"}
                      accept=".pdf,.png,.jpg,.jpeg,.docx"
                      onUploaded={(url) => setHwFiles((prev) => ({ ...prev, [hw.id]: url }))}
                    />
                    <Button size="sm" disabled={submittingId === hw.id} onClick={() => submitHomework(hw.id)}>
                      {submittingId === hw.id ? "Submitting..." : "Submit Assignment"}
                    </Button>
                  </div>
                )}
              </div>
            ))
          ) : (
            <p className="py-6 text-sm text-slate-500">
              No {isCollege ? "assignments" : "homework"} matching your filter.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
