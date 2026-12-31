"use client";

import React, { useMemo, useState } from "react";
import {
  Bell,
  Download,
  Droplets,
  Edit3,
  HeartPulse,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { ScreenModal } from "@/components/ui/ScreenModal";

interface StudentMedicalMeta {
  id: string;
  name: string;
  admissionNumber: string;
  bloodGroup: string;
  parentName: string;
  parentPhone: string;
  pastVisits: number;
}

interface MedicalRow {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  bloodGroup: string;
  visitDate: string;
  symptoms: string;
  treatment: string;
  notes: string;
  parentNotified: boolean;
}

export function InfirmaryClient({
  students,
  records: initialRecords,
}: {
  students: StudentMedicalMeta[];
  records: MedicalRow[];
}) {
  const [records, setRecords] = useState(initialRecords);
  const [search, setSearch] = useState("");
  const [alertFilter, setAlertFilter] = useState<"ALL" | "NOTIFIED" | "INTERNAL">("ALL");

  const [form, setForm] = useState({
    studentId: students[0]?.id ?? "",
    symptoms: "",
    treatment: "",
    notes: "",
    parentNotified: true,
  });
  const [editing, setEditing] = useState<MedicalRow | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const selectedStudent = students.find((s) => s.id === form.studentId);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayVisits = records.filter((r) => r.visitDate === todayStr).length;
  const alertsSent = records.filter((r) => r.parentNotified).length;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (alertFilter === "NOTIFIED" && !r.parentNotified) return false;
      if (alertFilter === "INTERNAL" && r.parentNotified) return false;
      if (!q) return true;
      return `${r.studentName} ${r.className} ${r.symptoms} ${r.treatment}`.toLowerCase().includes(q);
    });
  }, [records, search, alertFilter]);

  async function addRecord(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ops/infirmary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Failed to log visit." });
        return;
      }
      const stuNameOnly = selectedStudent?.name.split(" (")[0] ?? "Student";
      const clsPart = selectedStudent?.name.match(/\(([^)]+)\)/)?.[1] ?? "Class";
      setRecords((prev) => [
        {
          id: data.record.id,
          studentId: form.studentId,
          studentName: stuNameOnly,
          className: clsPart,
          bloodGroup: selectedStudent?.bloodGroup ?? "—",
          visitDate: todayStr,
          symptoms: form.symptoms,
          treatment: form.treatment,
          notes: form.notes,
          parentNotified: form.parentNotified,
        },
        ...prev,
      ]);
      setForm((prev) => ({ ...prev, symptoms: "", treatment: "", notes: "" }));
      setMsg({ ok: true, text: "Medical visit recorded & encrypted." });
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ops/infirmary", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          symptoms: editing.symptoms,
          treatment: editing.treatment,
          notes: editing.notes,
          parentNotified: editing.parentNotified,
        }),
      });
      if (res.ok) {
        setRecords((prev) => prev.map((r) => (r.id === editing.id ? editing : r)));
        setEditing(null);
        setMsg({ ok: true, text: "Medical record updated." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function notifyParent(id: string) {
    const res = await fetch("/api/ops/infirmary", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action: "NOTIFY_PARENT" }),
    });
    if (res.ok) {
      setRecords((prev) => prev.map((r) => (r.id === id ? { ...r, parentNotified: true } : r)));
      setMsg({ ok: true, text: "Parent WhatsApp alert triggered." });
    }
  }

  async function deleteRecord(id: string) {
    const res = await fetch(`/api/ops/infirmary?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setRecords((prev) => prev.filter((r) => r.id !== id));
      setMsg({ ok: true, text: "Medical record deleted." });
    }
  }

  function exportCsv() {
    const rows = [
      ["Date", "Student", "Class", "Blood Group", "Symptoms", "Treatment", "Parent Notified"],
      ...filtered.map((r) => [
        r.visitDate,
        r.studentName,
        r.className,
        r.bloodGroup,
        r.symptoms,
        r.treatment,
        r.parentNotified ? "YES" : "NO",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Infirmary_Log_${todayStr}.csv`;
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
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Total Infirmary Visits</p>
              <p className="text-2xl font-bold text-slate-900">{records.length}</p>
            </div>
            <HeartPulse className="h-7 w-7 text-red-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Visits Today</p>
              <p className="text-2xl font-bold text-amber-700">{todayVisits}</p>
            </div>
            <ShieldCheck className="h-7 w-7 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Parent Alerts Sent</p>
              <p className="text-2xl font-bold text-emerald-700">{alertsSent}</p>
            </div>
            <Bell className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Form + Selected Student Quick Medical Card */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <HeartPulse className="h-5 w-5 text-red-600" /> Log Infirmary Visit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addRecord} className="grid gap-3 sm:grid-cols-2">
              <Select value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })}>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
              <Input
                placeholder="Symptoms (Fever, Headache, Injury...) *"
                required
                value={form.symptoms}
                onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
              />
              <Input
                placeholder="Treatment / First Aid Given *"
                required
                value={form.treatment}
                onChange={(e) => setForm({ ...form, treatment: e.target.value })}
              />
              <Input
                placeholder="Confidential Notes (AES-256 Encrypted)"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={form.parentNotified}
                  onChange={(e) => setForm({ ...form, parentNotified: e.target.checked })}
                />
                Trigger Instant Parent WhatsApp Alert
              </label>
              <Button type="submit" disabled={busy}>
                <Plus className="h-4 w-4" /> {busy ? "Saving..." : "Save Medical Record"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Student Quick Medical Profile</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {selectedStudent ? (
              <>
                <div>
                  <p className="text-sm font-bold text-slate-900">{selectedStudent.name}</p>
                  <p className="text-slate-500">Adm #: {selectedStudent.admissionNumber}</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-red-50 p-2.5">
                    <span className="text-red-700 flex items-center gap-1 font-semibold">
                      <Droplets className="h-3.5 w-3.5" /> Blood Group
                    </span>
                    <p className="text-base font-extrabold text-red-900 mt-0.5">{selectedStudent.bloodGroup}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-2.5">
                    <span className="text-slate-500 font-semibold">Past Visits</span>
                    <p className="text-base font-extrabold text-slate-900 mt-0.5">{selectedStudent.pastVisits}</p>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5">
                  <p className="text-slate-500">Emergency Guardian</p>
                  <p className="font-semibold text-slate-900 mt-0.5">{selectedStudent.parentName}</p>
                  {selectedStudent.parentPhone ? (
                    <a
                      href={`tel:${selectedStudent.parentPhone}`}
                      className="mt-1 inline-flex items-center gap-1 font-mono font-bold text-blue-600 hover:underline"
                    >
                      <Phone className="h-3 w-3" /> {selectedStudent.parentPhone}
                    </a>
                  ) : (
                    <span className="text-slate-400">No phone on record</span>
                  )}
                </div>
              </>
            ) : (
              <p className="text-slate-500">No active students found.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Edit Modal */}
      <ScreenModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Medical Record: ${editing?.studentName ?? ""}`}
        subtitle={editing ? `${editing.className} · ${editing.visitDate}` : undefined}
        maxWidthClass="max-w-md"
      >
        {editing && (
          <form onSubmit={saveEdit} className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-600">Symptoms / Reason</label>
              <Input
                required
                value={editing.symptoms}
                onChange={(e) => setEditing({ ...editing, symptoms: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Treatment / First Aid</label>
              <Input
                required
                value={editing.treatment}
                onChange={(e) => setEditing({ ...editing, treatment: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Confidential Notes</label>
              <Input
                placeholder="Confidential Notes"
                value={editing.notes}
                onChange={(e) => setEditing({ ...editing, notes: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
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

      {/* Infirmary Log */}
      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle>Infirmary Log ({filtered.length})</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search student, symptoms..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 w-full sm:w-52"
              />
            </div>
            <Select
              value={alertFilter}
              onChange={(e) => setAlertFilter(e.target.value as "ALL" | "NOTIFIED" | "INTERNAL")}
              className="w-36"
            >
              <option value="ALL">All Visits</option>
              <option value="NOTIFIED">Parent Notified</option>
              <option value="INTERNAL">Internal Only</option>
            </Select>
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100 text-sm">
          {filtered.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No infirmary records match your filter.</p>
          ) : (
            filtered.map((r) => (
              <div key={r.id} className="py-3 flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">
                      {r.studentName} ({r.className})
                    </span>
                    <Badge variant="outline">Blood: {r.bloodGroup}</Badge>
                    <span className="text-xs text-slate-400">{r.visitDate}</span>
                  </div>
                  <p className="text-xs text-slate-600">
                    <strong>Symptoms:</strong> {r.symptoms} · <strong>Treatment:</strong> {r.treatment}
                  </p>
                  {r.notes && (
                    <p className="text-xs text-slate-500">
                      <strong>Encrypted Notes:</strong> {r.notes}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <Badge variant={r.parentNotified ? "success" : "warning"}>
                    {r.parentNotified ? "Parent Notified" : "Internal Only"}
                  </Badge>
                  {!r.parentNotified && (
                    <Button size="sm" variant="outline" onClick={() => notifyParent(r.id)}>
                      <Bell className="h-3.5 w-3.5" /> Notify Parent
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    className="p-1.5 text-slate-400 hover:text-indigo-600 cursor-pointer"
                    title="Edit Record"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteRecord(r.id)}
                    className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                    title="Delete Record"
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
