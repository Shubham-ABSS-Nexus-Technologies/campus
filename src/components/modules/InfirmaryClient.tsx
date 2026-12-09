"use client";

import React, { useState } from "react";
import { HeartPulse, Plus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

export function InfirmaryClient({
  students,
  records,
}: {
  students: Array<{ id: string; name: string }>;
  records: Array<{
    id: string;
    studentName: string;
    className: string;
    visitDate: string;
    symptoms: string;
    treatment: string;
    notes: string;
    parentNotified: boolean;
  }>;
}) {
  const [form, setForm] = useState({
    studentId: students[0]?.id ?? "",
    symptoms: "",
    treatment: "",
    notes: "",
    parentNotified: true,
  });

  async function addRecord(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ops/infirmary", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <HeartPulse className="h-5 w-5 text-red-600" /> Log Infirmary Visit
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={addRecord} className="grid gap-3 sm:grid-cols-2">
            <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Input placeholder="Symptoms" required value={form.symptoms} onChange={(e) => setForm({ ...form, symptoms: e.target.value })} />
            <Input placeholder="Treatment Given" required value={form.treatment} onChange={(e) => setForm({ ...form, treatment: e.target.value })} />
            <Input placeholder="Confidential Notes (AES-256 Encrypted)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input type="checkbox" checked={form.parentNotified} onChange={(e) => setForm({ ...form, parentNotified: e.target.checked })} />
              Trigger Instant Parent Notification
            </label>
            <Button type="submit"><Plus className="h-4 w-4" /> Save Medical Record</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Infirmary Log ({records.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100 text-sm">
          {records.map((r) => (
            <div key={r.id} className="py-3 space-y-1">
              <div className="flex justify-between items-center">
                <span className="font-semibold text-slate-900">{r.studentName} ({r.className})</span>
                <div className="flex gap-2">
                  <Badge variant={r.parentNotified ? "success" : "warning"}>
                    {r.parentNotified ? "Parent Notified" : "Internal Only"}
                  </Badge>
                  <span className="text-xs text-slate-400">{r.visitDate}</span>
                </div>
              </div>
              <p className="text-xs text-slate-600"><strong>Symptoms:</strong> {r.symptoms} · <strong>Treatment:</strong> {r.treatment}</p>
              {r.notes && <p className="text-xs text-slate-500"><strong>Notes:</strong> {r.notes}</p>}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
