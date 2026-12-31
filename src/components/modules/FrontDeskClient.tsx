"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Download,
  Edit3,
  LogOut,
  PhoneCall,
  Plus,
  Printer,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { ModalPortal, ScreenModal } from "@/components/ui/ScreenModal";

interface VisitorRow {
  id: string;
  visitorName: string;
  phone: string;
  purpose: string;
  personToMeet: string;
  type: string;
  notes: string;
  checkInAt: string;
  checkOutAt: string | null;
}

export function FrontDeskClient({
  schoolName,
  initialLogs,
}: {
  schoolName: string;
  initialLogs: VisitorRow[];
}) {
  const [logs, setLogs] = useState(initialLogs);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "VISITOR" | "CALL_ENQUIRY">("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "INSIDE" | "OUT">("ALL");

  const [form, setForm] = useState({
    visitorName: "",
    phone: "",
    purpose: "",
    personToMeet: "Principal",
    type: "VISITOR",
    notes: "",
  });
  const [editing, setEditing] = useState<VisitorRow | null>(null);
  const [badgePass, setBadgePass] = useState<VisitorRow | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const todayPrefix = new Date().toISOString().slice(0, 10);
  const insideCount = logs.filter((l) => l.type === "VISITOR" && !l.checkOutAt).length;
  const callCount = logs.filter((l) => l.type === "CALL_ENQUIRY").length;
  const todayCount = logs.filter((l) => l.checkInAt.slice(0, 10) === todayPrefix).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (typeFilter !== "ALL" && l.type !== typeFilter) return false;
      if (statusFilter === "INSIDE" && l.checkOutAt) return false;
      if (statusFilter === "OUT" && !l.checkOutAt) return false;
      if (!q) return true;
      return `${l.visitorName} ${l.phone} ${l.purpose} ${l.personToMeet} ${l.notes}`
        .toLowerCase()
        .includes(q);
    });
  }, [logs, search, typeFilter, statusFilter]);

  async function addLog(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ops/front-desk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Failed to log entry." });
        return;
      }
      const created: VisitorRow = {
        ...data.log,
        notes: data.log.notes ?? "",
        checkInAt: data.log.checkInAt ?? new Date().toISOString(),
        checkOutAt: data.log.checkOutAt ?? null,
      };
      setLogs((prev) => [created, ...prev]);
      setForm({ visitorName: "", phone: "", purpose: "", personToMeet: "Principal", type: form.type, notes: "" });
      setMsg({ ok: true, text: `Logged ${created.visitorName}.` });
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ops/front-desk", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      const data = await res.json();
      if (res.ok && data.log) {
        setLogs((prev) =>
          prev.map((l) => (l.id === editing.id ? { ...l, ...data.log, notes: data.log.notes ?? "" } : l))
        );
        setEditing(null);
        setMsg({ ok: true, text: "Visitor log updated." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function checkOut(id: string) {
    const res = await fetch("/api/ops/front-desk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CHECK_OUT", id }),
    });
    const data = await res.json();
    if (res.ok) {
      setLogs((prev) =>
        prev.map((l) => (l.id === id ? { ...l, checkOutAt: data.checkOutAt ?? new Date().toISOString() } : l))
      );
    }
  }

  async function deleteLog(id: string) {
    const res = await fetch(`/api/ops/front-desk?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setLogs((prev) => prev.filter((l) => l.id !== id));
      setMsg({ ok: true, text: "Entry deleted." });
    }
  }

  function exportCsv() {
    const rows = [
      ["Visitor Name", "Phone", "Type", "Person To Meet", "Purpose", "Notes", "Check In", "Check Out"],
      ...filtered.map((l) => [
        l.visitorName,
        l.phone,
        l.type,
        l.personToMeet,
        l.purpose,
        l.notes,
        new Date(l.checkInAt).toLocaleString("en-IN"),
        l.checkOutAt ? new Date(l.checkOutAt).toLocaleString("en-IN") : "ON CAMPUS",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Visitor_Register_${todayPrefix}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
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
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Today&apos;s Entries</p>
              <p className="text-2xl font-bold text-slate-900">{todayCount}</p>
            </div>
            <Users className="h-7 w-7 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Visitors Inside Campus</p>
              <p className="text-2xl font-bold text-amber-700">{insideCount}</p>
            </div>
            <UserCheck className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Call Enquiries</p>
              <p className="text-2xl font-bold text-indigo-700">{callCount}</p>
            </div>
            <PhoneCall className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Checked Out</p>
              <p className="text-2xl font-bold text-emerald-700">
                {logs.filter((l) => Boolean(l.checkOutAt)).length}
              </p>
            </div>
            <CheckCircle2 className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Add Visitor / Enquiry */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">New Visitor / Call Enquiry</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={addLog} className="grid gap-3 sm:grid-cols-6">
            <Input
              placeholder="Visitor / Caller Name *"
              required
              value={form.visitorName}
              onChange={(e) => setForm({ ...form, visitorName: e.target.value })}
            />
            <Input
              placeholder="Mobile Number *"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              placeholder="Purpose (Admission, Meet...) *"
              required
              value={form.purpose}
              onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            />
            <Input
              placeholder="Person to Meet *"
              required
              value={form.personToMeet}
              onChange={(e) => setForm({ ...form, personToMeet: e.target.value })}
            />
            <Input
              placeholder="Notes / ID Card # (optional)"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
            <div className="flex gap-2">
              <Select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="VISITOR">Visitor</option>
                <option value="CALL_ENQUIRY">Call Enquiry</option>
              </Select>
              <Button type="submit" disabled={busy}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Edit Modal */}
      <ScreenModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Visitor Entry: ${editing?.visitorName ?? ""}`}
        subtitle={editing?.phone}
        maxWidthClass="max-w-lg"
      >
        {editing && (
          <form onSubmit={saveEdit} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Visitor Name</label>
              <Input
                required
                value={editing.visitorName}
                onChange={(e) => setEditing({ ...editing, visitorName: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Phone</label>
              <Input
                required
                value={editing.phone}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Purpose</label>
              <Input
                required
                value={editing.purpose}
                onChange={(e) => setEditing({ ...editing, purpose: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Person to Meet</label>
              <Input
                required
                value={editing.personToMeet}
                onChange={(e) => setEditing({ ...editing, personToMeet: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Notes</label>
              <Input
                placeholder="Notes"
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}
      </ScreenModal>

      {/* Printable Visitor Badge Preview */}
      {badgePass && (
        <ModalPortal>
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-900/60 p-3 sm:p-4 overflow-y-auto print:bg-white print:p-0">
            <div className="my-auto w-full max-w-sm max-h-[90dvh] overflow-y-auto rounded-2xl bg-white p-5 sm:p-6 shadow-2xl border-2 border-slate-900">
            <div className="flex items-start justify-between border-b border-slate-200 pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-red-600">Visitor Gate Badge</p>
                <h3 className="text-lg font-extrabold text-slate-900">{schoolName}</h3>
              </div>
              <button type="button" onClick={() => setBadgePass(null)} className="text-slate-400 hover:text-slate-700 print:hidden">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Visitor</span>
                <span className="font-bold text-slate-900">{badgePass.visitorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Phone</span>
                <span className="font-mono text-slate-800">{badgePass.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Meeting</span>
                <span className="font-semibold text-slate-900">{badgePass.personToMeet}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Purpose</span>
                <span className="text-slate-800">{badgePass.purpose}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Check-In</span>
                <span className="text-xs text-slate-700">
                  {new Date(badgePass.checkInAt).toLocaleString("en-IN")}
                </span>
              </div>
              {badgePass.notes && (
                <div className="flex justify-between">
                  <span className="text-slate-500">Notes</span>
                  <span className="text-xs text-slate-700">{badgePass.notes}</span>
                </div>
              )}
              <div className="mt-3 rounded-lg bg-slate-100 px-3 py-2 text-center font-mono text-xs font-bold text-slate-700">
                PASS #{badgePass.id.slice(-8).toUpperCase()}
              </div>
            </div>
            <div className="mt-5 flex gap-2 print:hidden">
              <Button className="flex-1" onClick={() => window.print()}>
                <Printer className="h-4 w-4" /> Print Badge
              </Button>
              <Button variant="outline" onClick={() => setBadgePass(null)}>
                Close
              </Button>
            </div>
          </div>
          </div>
        </ModalPortal>
      )}

      {/* Register + Filters */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Visitor Register ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name, phone, purpose..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-full sm:w-52"
              />
            </div>
            <Select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as "ALL" | "VISITOR" | "CALL_ENQUIRY")}
              className="w-36"
            >
              <option value="ALL">All Types</option>
              <option value="VISITOR">Visitors</option>
              <option value="CALL_ENQUIRY">Call Enquiries</option>
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | "INSIDE" | "OUT")}
              className="w-36"
            >
              <option value="ALL">All Status</option>
              <option value="INSIDE">Inside Campus</option>
              <option value="OUT">Checked Out</option>
            </Select>
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No visitor entries match your filter.</p>
          ) : (
            filtered.map((l) => (
              <div key={l.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-slate-900">{l.visitorName}</span>
                    <span className="text-xs font-mono text-slate-500">{l.phone}</span>
                    <Badge variant="outline">{l.type}</Badge>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    To meet: <strong>{l.personToMeet}</strong> · Purpose: {l.purpose}
                    {l.notes ? ` · ${l.notes}` : ""}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    In: {new Date(l.checkInAt).toLocaleString("en-IN")}
                    {l.checkOutAt ? ` · Out: ${new Date(l.checkOutAt).toLocaleString("en-IN")}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {l.type === "CALL_ENQUIRY" && (
                    <Link
                      href="/admin/admissions"
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      <UserPlus className="h-3 w-3" /> Enroll
                    </Link>
                  )}
                  <Button size="sm" variant="outline" onClick={() => setBadgePass(l)}>
                    <Printer className="h-3.5 w-3.5" /> Pass
                  </Button>
                  {l.checkOutAt ? (
                    <Badge variant="success">Checked Out</Badge>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => checkOut(l.id)}>
                      <LogOut className="h-3.5 w-3.5" /> Check Out
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing(l)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 cursor-pointer"
                    title="Edit Entry"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteLog(l.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Delete Entry"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
