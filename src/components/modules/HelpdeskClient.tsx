"use client";

import React, { useState } from "react";
import { LifeBuoy, Plus, CheckCircle2 } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

interface TicketRow {
  id: string;
  subject: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  resolutionNote: string | null;
  createdByName: string;
  createdAt: string;
}

export function HelpdeskClient({
  isAdmin,
  initialTickets,
}: {
  isAdmin: boolean;
  initialTickets: TicketRow[];
}) {
  const [tickets, setTickets] = useState(initialTickets);
  const [form, setForm] = useState({ subject: "", description: "", category: "GENERAL", priority: "MEDIUM" });
  const [replyNotes, setReplyNotes] = useState<Record<string, string>>({});

  async function submitTicket(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/helpdesk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  async function resolveTicket(id: string) {
    const note = replyNotes[id] ?? "Resolved by administration.";
    const res = await fetch("/api/helpdesk", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "RESOLVED", resolutionNote: note }),
    });
    if (res.ok) {
      setTickets((prev) =>
        prev.map((t) => (t.id === id ? { ...t, status: "RESOLVED", resolutionNote: note } : t))
      );
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><LifeBuoy className="h-5 w-5 text-blue-600" /> Raise Support Ticket</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={submitTicket} className="grid gap-3 sm:grid-cols-4">
            <Input placeholder="Subject" required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="GENERAL">General</option>
              <option value="FEES">Fees</option>
              <option value="TRANSPORT">Transport</option>
              <option value="ACADEMICS">Academics</option>
            </Select>
            <Select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </Select>
            <Button type="submit"><Plus className="h-4 w-4" /> Submit Ticket</Button>
            <Input className="sm:col-span-4" placeholder="Describe your issue or request..." required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </form>
        </CardContent>
      </Card>

      <div className="space-y-3">
        {tickets.map((t) => (
          <Card key={t.id}>
            <CardContent className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900">{t.subject}</span>
                  <span className="ml-2 text-xs text-slate-500">by {t.createdByName} · {t.createdAt}</span>
                </div>
                <div className="flex gap-1.5">
                  <Badge variant="outline">{t.category}</Badge>
                  <Badge variant={t.priority === "HIGH" ? "danger" : "warning"}>{t.priority}</Badge>
                  <Badge variant={t.status === "RESOLVED" ? "success" : "default"}>{t.status}</Badge>
                </div>
              </div>
              <p className="text-xs text-slate-600">{t.description}</p>
              {t.resolutionNote && (
                <p className="rounded bg-emerald-50 p-2 text-xs text-emerald-800">
                  <strong>Resolution:</strong> {t.resolutionNote}
                </p>
              )}
              {isAdmin && t.status !== "RESOLVED" && (
                <div className="flex gap-2 pt-1">
                  <Input
                    placeholder="Reply / resolution note..."
                    value={replyNotes[t.id] ?? ""}
                    onChange={(e) => setReplyNotes({ ...replyNotes, [t.id]: e.target.value })}
                    className="h-8 text-xs"
                  />
                  <Button size="sm" onClick={() => resolveTicket(t.id)}>
                    <CheckCircle2 className="h-3.5 w-3.5" /> Mark Resolved
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
