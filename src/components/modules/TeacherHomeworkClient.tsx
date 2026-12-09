"use client";

import React, { useState } from "react";
import { Plus, Check, X } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";

export function TeacherHomeworkClient({
  sections,
  subjects,
  initialHomeworks,
  initialNotices,
  initialLeaves,
}: {
  sections: Array<{ id: string; label: string }>;
  subjects: Array<{ id: string; name: string }>;
  initialHomeworks: Array<{ id: string; title: string; description: string; dueDate: string; className: string; subjectName: string }>;
  initialNotices: Array<{ id: string; title: string; content: string; publishedAt: string }>;
  initialLeaves: Array<{ id: string; studentName: string; fromDate: string; toDate: string; reason: string; status: string }>;
}) {
  const [homeworks] = useState(initialHomeworks);
  const [notices] = useState(initialNotices);
  const [leaves, setLeaves] = useState(initialLeaves);
  const [msg, setMsg] = useState("");

  const [hwForm, setHwForm] = useState({
    sectionId: sections[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    title: "",
    description: "",
    dueDate: new Date(Date.now() + 86400000 * 2).toISOString().slice(0, 10),
    attachmentUrl: "",
  });

  const [noticeForm, setNoticeForm] = useState({ title: "", content: "" });

  async function postHomework(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/communication/homework", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(hwForm),
    });
    if (res.ok) {
      setMsg("Homework posted!");
      window.location.reload();
    }
  }

  async function postNotice(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/communication/notices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(noticeForm),
    });
    if (res.ok) {
      setMsg("Notice published!");
      window.location.reload();
    }
  }

  async function handleLeave(id: string, status: "APPROVED" | "REJECTED") {
    const res = await fetch("/api/communication/leaves", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setLeaves((prev) => prev.map((l) => (l.id === id ? { ...l, status } : l)));
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Assign Homework</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={postHomework} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <Select value={hwForm.sectionId} onChange={(e) => setHwForm({ ...hwForm, sectionId: e.target.value })}>
                  {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </Select>
                <Select value={hwForm.subjectId} onChange={(e) => setHwForm({ ...hwForm, subjectId: e.target.value })}>
                  {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </Select>
              </div>
              <Input placeholder="Homework Title" required value={hwForm.title} onChange={(e) => setHwForm({ ...hwForm, title: e.target.value })} />
              <Input placeholder="Instructions / Chapter details" required value={hwForm.description} onChange={(e) => setHwForm({ ...hwForm, description: e.target.value })} />
              <div className="flex flex-wrap items-center gap-2">
                <Input type="date" value={hwForm.dueDate} onChange={(e) => setHwForm({ ...hwForm, dueDate: e.target.value })} className="w-40" />
                <FileUploadButton label="Attach PDF/Img" onUploaded={(url) => setHwForm({ ...hwForm, attachmentUrl: url })} />
                <Button type="submit" className="shrink-0 ml-auto"><Plus className="h-4 w-4" /> Post</Button>
              </div>
              {hwForm.attachmentUrl && <p className="text-[11px] text-emerald-700 truncate">Attached: {hwForm.attachmentUrl}</p>}
            </form>
            <div className="divide-y divide-slate-100 pt-2">
              {homeworks.map((h) => (
                <div key={h.id} className="py-2 text-xs">
                  <div className="font-semibold text-slate-900">{h.title} ({h.className} · {h.subjectName})</div>
                  <div className="text-slate-500">{h.description} · Due {h.dueDate}</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Publish School Notice</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={postNotice} className="space-y-3">
              <Input placeholder="Notice Title" required value={noticeForm.title} onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })} />
              <Input placeholder="Notice Message" required value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })} />
              <Button type="submit"><Plus className="h-4 w-4" /> Publish Notice</Button>
            </form>
            <div className="divide-y divide-slate-100 pt-2">
              {notices.map((n) => (
                <div key={n.id} className="py-2 text-xs">
                  <div className="font-semibold text-slate-900">{n.title}</div>
                  <div className="text-slate-500">{n.content} ({n.publishedAt})</div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Leave Applications</CardTitle></CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {leaves.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <span className="font-semibold text-slate-900">{l.studentName}</span>
                  <span className="ml-2 text-xs text-slate-500">{l.fromDate} to {l.toDate} — {l.reason}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"}>
                    {l.status}
                  </Badge>
                  {l.status === "PENDING" && (
                    <>
                      <Button size="sm" variant="outline" onClick={() => handleLeave(l.id, "APPROVED")}>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleLeave(l.id, "REJECTED")}>
                        <X className="h-3.5 w-3.5 text-red-600" />
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
