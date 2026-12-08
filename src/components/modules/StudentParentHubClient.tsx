"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Badge } from "@/components/ui/primitives";

export function StudentParentHubClient({
  homeworks,
  notices,
  initialLeaves,
  studentId,
}: {
  homeworks: Array<{ id: string; title: string; description: string; dueDate: string; subjectName: string }>;
  notices: Array<{ id: string; title: string; content: string; publishedAt: string }>;
  initialLeaves: Array<{ id: string; fromDate: string; toDate: string; reason: string; status: string }>;
  studentId?: string;
}) {
  const [leaves, setLeaves] = useState(initialLeaves);
  const [form, setForm] = useState({
    fromDate: new Date().toISOString().slice(0, 10),
    toDate: new Date().toISOString().slice(0, 10),
    reason: "",
  });

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/communication/leaves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, studentId }),
    });
    if (res.ok) {
      const data = await res.json();
      setLeaves((prev) => [
        {
          id: data.leave.id,
          fromDate: form.fromDate,
          toDate: form.toDate,
          reason: form.reason,
          status: "PENDING",
        },
        ...prev,
      ]);
      setForm({ ...form, reason: "" });
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Homework &amp; Assignments</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {homeworks.length === 0 ? (
            <p className="text-sm text-slate-500">No active homework.</p>
          ) : (
            homeworks.map((h) => (
              <div key={h.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <div className="flex justify-between">
                  <span className="font-semibold text-slate-900">{h.title}</span>
                  <Badge variant="outline">{h.subjectName}</Badge>
                </div>
                <p className="mt-1 text-xs text-slate-600">{h.description}</p>
                <p className="mt-1 text-[11px] text-slate-400">Due: {h.dueDate}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>School Notices</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {notices.length === 0 ? (
            <p className="text-sm text-slate-500">No notices published.</p>
          ) : (
            notices.map((n) => (
              <div key={n.id} className="rounded-lg border border-slate-200 p-3 text-sm">
                <p className="font-semibold text-slate-900">{n.title}</p>
                <p className="mt-1 text-xs text-slate-600">{n.content}</p>
                <p className="mt-1 text-[11px] text-slate-400">{n.publishedAt}</p>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Card className="md:col-span-2">
        <CardHeader><CardTitle>Apply for Leave</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={submitLeave} className="grid gap-3 sm:grid-cols-4">
            <Input type="date" value={form.fromDate} onChange={(e) => setForm({ ...form, fromDate: e.target.value })} />
            <Input type="date" value={form.toDate} onChange={(e) => setForm({ ...form, toDate: e.target.value })} />
            <Input placeholder="Reason for leave" required value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
            <Button type="submit"><Plus className="h-4 w-4" /> Submit Leave</Button>
          </form>
          <div className="divide-y divide-slate-100">
            {leaves.map((l) => (
              <div key={l.id} className="flex justify-between py-2 text-sm">
                <span>{l.fromDate} to {l.toDate} — {l.reason}</span>
                <Badge variant={l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"}>
                  {l.status}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
