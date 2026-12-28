"use client";

import React, { useMemo, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, FileText, Search } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";

export interface StudentHomeworkRow {
  id: string;
  title: string;
  description: string;
  subjectName: string;
  dueDate: string;
  submitted: boolean;
  submissionStatus?: string;
  attachmentUrl?: string | null;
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
  const [statusFilter, setStatusFilter] = useState<"ALL" | "PENDING" | "SUBMITTED">("ALL");
  const [hwNotes, setHwNotes] = useState<Record<string, string>>({});
  const [hwFiles, setHwFiles] = useState<Record<string, string>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const pendingCount = hwList.filter((h) => !h.submitted).length;
  const submittedCount = hwList.filter((h) => h.submitted).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return hwList.filter((h) => {
      if (statusFilter === "PENDING" && h.submitted) return false;
      if (statusFilter === "SUBMITTED" && !h.submitted) return false;
      if (!q) return true;
      return `${h.title} ${h.description} ${h.subjectName}`.toLowerCase().includes(q);
    });
  }, [hwList, search, statusFilter]);

  async function submitHomework(homeworkId: string) {
    setSubmittingId(homeworkId);
    setMsg(null);
    try {
      const res = await fetch("/api/communication/homework", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homeworkId,
          content: hwNotes[homeworkId] || "Submitted online",
          attachmentUrl: hwFiles[homeworkId] || undefined,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setMsg({ ok: false, text: d.error ?? "Failed to submit homework." });
        return;
      }
      setHwList((prev) =>
        prev.map((item) =>
          item.id === homeworkId
            ? {
                ...item,
                submitted: true,
                submissionStatus: "SUBMITTED",
                attachmentUrl: hwFiles[homeworkId] ?? item.attachmentUrl,
              }
            : item
        )
      );
      setMsg({ ok: true, text: "Assignment submitted successfully!" });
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
          View pending tasks, attach solution PDFs or photos, and track teacher submission status.
        </p>
      </div>

      {msg && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            msg.ok ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {msg.text}
        </div>
      )}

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
                <p className="text-[11px] text-slate-400">
                  Due: {new Date(hw.dueDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                </p>
                {hw.attachmentUrl && (
                  <a
                    href={hw.attachmentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    View Uploaded File <ExternalLink className="h-3 w-3" />
                  </a>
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
