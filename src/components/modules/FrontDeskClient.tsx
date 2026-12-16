"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Plus, LogOut, UserPlus } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

export function FrontDeskClient({
  initialLogs,
}: {
  initialLogs: Array<{
    id: string;
    visitorName: string;
    phone: string;
    purpose: string;
    personToMeet: string;
    type: string;
    checkInAt: string;
    checkOutAt: string | null;
  }>;
}) {
  const [logs, setLogs] = useState(initialLogs);
  const [form, setForm] = useState({
    visitorName: "",
    phone: "",
    purpose: "",
    personToMeet: "Principal",
    type: "VISITOR",
  });

  async function addLog(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ops/front-desk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  async function checkOut(id: string) {
    const res = await fetch("/api/ops/front-desk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CHECK_OUT", id }),
    });
    if (res.ok) {
      setLogs((prev) =>
        prev.map((l) => (l.id === id ? { ...l, checkOutAt: new Date().toISOString() } : l))
      );
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>New Visitor / Call Entry</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={addLog} className="grid gap-3 sm:grid-cols-5">
            <Input placeholder="Visitor Name" required value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} />
            <Input placeholder="Phone" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input placeholder="Purpose" required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} />
            <Input placeholder="Person to Meet" required value={form.personToMeet} onChange={(e) => setForm({ ...form, personToMeet: e.target.value })} />
            <div className="flex gap-2">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="VISITOR">Visitor</option>
                <option value="CALL_ENQUIRY">Call Enquiry</option>
              </Select>
              <Button type="submit"><Plus className="h-4 w-4" /></Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Visitor Register ({logs.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {logs.map((l) => (
            <div key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <span className="font-semibold text-slate-900">{l.visitorName}</span>
                <span className="ml-2 text-xs text-slate-500">{l.phone} · To meet: {l.personToMeet}</span>
                <p className="text-xs text-slate-500">{l.purpose}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{l.type}</Badge>
                {l.type === "CALL_ENQUIRY" && (
                  <Link
                    href="/admin/admissions"
                    className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                  >
                    <UserPlus className="h-3 w-3" /> Enroll
                  </Link>
                )}
                {l.checkOutAt ? (
                  <Badge variant="success">Checked Out</Badge>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => checkOut(l.id)}>
                    <LogOut className="h-3.5 w-3.5" /> Check Out
                  </Button>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
