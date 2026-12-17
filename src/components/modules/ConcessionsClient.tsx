"use client";

import React, { useState } from "react";
import { Award, Plus } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface ConcessionRow {
  id: string;
  studentName: string;
  title: string;
  discountType: string;
  discountValue: number;
  academicYear: string;
}

export function ConcessionsClient({
  students,
  initialConcessions,
}: {
  students: Array<{ id: string; name: string }>;
  initialConcessions: ConcessionRow[];
}) {
  const [form, setForm] = useState({
    studentId: students[0]?.id ?? "",
    title: "Merit Scholarship",
    discountType: "PERCENTAGE",
    discountValue: "20",
    academicYear: "2026-27",
  });

  async function addConcession(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/accountant/concessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Assign Scholarship / Fee Concession</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addConcession} className="grid gap-3 sm:grid-cols-5">
            <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Input placeholder="Title (e.g. Sibling Discount)" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select value={form.discountType} onChange={(e) => setForm({ ...form, discountType: e.target.value })}>
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed Amount (₹)</option>
            </Select>
            <Input type="number" placeholder="Value" required value={form.discountValue} onChange={(e) => setForm({ ...form, discountValue: e.target.value })} />
            <Button type="submit"><Plus className="h-4 w-4" /> Assign</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Award className="h-5 w-5 text-emerald-600" /> Active Concessions ({initialConcessions.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {initialConcessions.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No scholarships or concessions assigned yet.</p>
          ) : (
            initialConcessions.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{c.studentName}</p>
                  <p className="text-xs text-slate-500">{c.title} · Session {c.academicYear}</p>
                </div>
                <Badge variant="success">
                  {c.discountType === "PERCENTAGE" ? `${c.discountValue}% OFF` : `₹${c.discountValue} OFF`}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
