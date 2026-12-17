"use client";

import React, { useState } from "react";
import { Calendar, Plus } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

interface SlotRow {
  id: string;
  teacherName: string;
  date: string;
  startTime: string;
  endTime: string;
  meetingMode: string;
  status: string;
}

export function PtmSchedulerClient({
  canPublish,
  canBook,
  initialSlots,
}: {
  canPublish: boolean;
  canBook: boolean;
  initialSlots: SlotRow[];
}) {
  const [slots, setSlots] = useState(initialSlots);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    startTime: "10:00",
    endTime: "10:20",
    meetingMode: "IN_PERSON",
    meetingLink: "",
  });

  async function publishSlot(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ptm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  async function bookSlot(slotId: string) {
    const res = await fetch("/api/ptm", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slotId }),
    });
    if (res.ok) {
      setSlots((prev) => prev.map((s) => (s.id === slotId ? { ...s, status: "BOOKED" } : s)));
    }
  }

  return (
    <div className="space-y-6">
      {canPublish && (
        <Card>
          <CardHeader><CardTitle>Publish PTM Time Slot</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={publishSlot} className="grid gap-3 sm:grid-cols-5">
              <Input type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              <Input type="time" required value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} />
              <Input type="time" required value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} />
              <Select value={form.meetingMode} onChange={(e) => setForm({ ...form, meetingMode: e.target.value })}>
                <option value="IN_PERSON">In-Person</option>
                <option value="ONLINE">Online</option>
              </Select>
              <Button type="submit"><Plus className="h-4 w-4" /> Publish</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 text-red-600" /> PTM Slots ({slots.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {slots.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No PTM slots published yet.</p>
          ) : (
            slots.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{s.teacherName}</p>
                  <p className="text-xs text-slate-500">{s.date} · {s.startTime} – {s.endTime} · {s.meetingMode}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={s.status === "AVAILABLE" ? "success" : "warning"}>{s.status}</Badge>
                  {canBook && s.status === "AVAILABLE" && (
                    <Button size="sm" onClick={() => bookSlot(s.id)}>Book Slot</Button>
                  )}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
