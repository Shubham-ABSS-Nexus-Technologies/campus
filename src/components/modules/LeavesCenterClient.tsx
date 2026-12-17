"use client";

import React, { useState } from "react";
import { Check, Send, X } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

interface LeaveRow {
  id: string;
  applicantName: string;
  studentName: string | null;
  fromDate: string;
  toDate: string;
  reason: string;
  status: string;
}

export function LeavesCenterClient({
  canSubmit,
  canReview,
  initialLeaves,
}: {
  canSubmit: boolean;
  canReview: boolean;
  initialLeaves: LeaveRow[];
}) {
  const [leaves, setLeaves] = useState(initialLeaves);
  const [fromDate, setFromDate] = useState(new Date().toISOString().slice(0, 10));
  const [toDate, setToDate] = useState(new Date().toISOString().slice(0, 10));
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/communication/leaves", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fromDate, toDate, reason }),
      });
      if (res.ok) {
        setReason("");
        setMsg("Leave request submitted.");
        window.location.reload();
      } else {
        const d = await res.json().catch(() => ({}));
        setMsg(d.error ?? "Failed to submit leave.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function reviewLeave(id: string, status: "APPROVED" | "REJECTED") {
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
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-800">
          {msg}
        </div>
      )}

      {canSubmit && (
        <Card>
          <CardHeader><CardTitle>Apply for Leave</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={submitLeave} className="grid gap-3 sm:grid-cols-4">
              <Input type="date" required value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
              <Input type="date" required value={toDate} onChange={(e) => setToDate(e.target.value)} />
              <Input placeholder="Reason (min 4 chars)" required value={reason} onChange={(e) => setReason(e.target.value)} className="sm:col-span-2" />
              <Button type="submit" disabled={busy} className="sm:col-span-4">
                <Send className="h-4 w-4" /> {busy ? "Submitting..." : "Submit Leave Application"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader><CardTitle>Leave Applications ({leaves.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {leaves.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No leave requests found.</p>
          ) : (
            leaves.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">
                    {l.studentName ?? l.applicantName}
                    {l.studentName && <span className="ml-2 text-xs font-normal text-slate-500">(Requested by {l.applicantName})</span>}
                  </p>
                  <p className="text-xs text-slate-500">{l.fromDate} → {l.toDate} · {l.reason}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={l.status === "APPROVED" ? "success" : l.status === "REJECTED" ? "danger" : "warning"}>
                    {l.status}
                  </Badge>
                  {canReview && l.status === "PENDING" && (
                    <>
                      <Button size="sm" onClick={() => reviewLeave(l.id, "APPROVED")}><Check className="h-3.5 w-3.5" /> Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => reviewLeave(l.id, "REJECTED")}><X className="h-3.5 w-3.5" /> Reject</Button>
                    </>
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
