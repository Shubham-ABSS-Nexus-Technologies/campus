"use client";

import React, { useMemo, useState } from "react";
import { Briefcase, Building2, Download, Edit3, Plus, Search, Trash2, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { ScreenModal } from "@/components/ui/ScreenModal";

interface ApplicationRow {
  id: string;
  studentName: string;
  admissionNumber: string;
  batch: string;
  status: string;
  appliedAt: string;
}

interface DriveRow {
  id: string;
  companyName: string;
  roleTitle: string;
  packageText: string;
  eligibility: string;
  deadline: string;
  isActive: boolean;
  applications: ApplicationRow[];
}

export function TpoPlacementsClient({
  drives: initialDrives,
  eligibleCount,
}: {
  drives: DriveRow[];
  eligibleCount: number;
}) {
  const [drives, setDrives] = useState(initialDrives);
  const [driveSearch, setDriveSearch] = useState("");
  const [driveFilter, setDriveFilter] = useState<"ALL" | "ACTIVE" | "CLOSED">("ALL");
  const [appStageFilter, setAppStageFilter] = useState<string>("ALL");
  const [selectedAppIds, setSelectedAppIds] = useState<Record<string, string[]>>({});
  const [editingDrive, setEditingDrive] = useState<DriveRow | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    companyName: "",
    roleTitle: "",
    packageText: "",
    eligibility: "CGPA >= 7.0, No active backlogs",
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });

  const totalApps = drives.reduce((s, d) => s + d.applications.length, 0);
  const shortlistedApps = drives.reduce(
    (s, d) => s + d.applications.filter((a) => a.status === "SHORTLISTED").length,
    0
  );
  const selectedApps = drives.reduce(
    (s, d) => s + d.applications.filter((a) => a.status === "SELECTED").length,
    0
  );

  const filteredDrives = useMemo(() => {
    const q = driveSearch.trim().toLowerCase();
    return drives.filter((d) => {
      if (driveFilter === "ACTIVE" && !d.isActive) return false;
      if (driveFilter === "CLOSED" && d.isActive) return false;
      if (!q) return true;
      return `${d.companyName} ${d.roleTitle} ${d.packageText} ${d.eligibility}`.toLowerCase().includes(q);
    });
  }, [drives, driveSearch, driveFilter]);

  async function createDrive(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/ops/placements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Could not publish drive." });
        return;
      }
      const d = data.drive;
      setDrives((prev) => [
        {
          id: d.id,
          companyName: d.companyName,
          roleTitle: d.roleTitle,
          packageText: d.packageText,
          eligibility: d.eligibility,
          deadline: String(d.deadline).slice(0, 10),
          isActive: d.isActive,
          applications: [],
        },
        ...prev,
      ]);
      setForm({ ...form, companyName: "", roleTitle: "", packageText: "" });
      setMsg({ ok: true, text: `Published ${d.companyName} placement drive.` });
    } finally {
      setBusy(false);
    }
  }

  async function saveEditDrive(e: React.FormEvent) {
    e.preventDefault();
    if (!editingDrive) return;
    setBusy(true);
    try {
      const res = await fetch("/api/ops/placements", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "EDIT_DRIVE",
          driveId: editingDrive.id,
          companyName: editingDrive.companyName,
          roleTitle: editingDrive.roleTitle,
          packageText: editingDrive.packageText,
          eligibility: editingDrive.eligibility,
          deadline: editingDrive.deadline,
        }),
      });
      if (res.ok) {
        setDrives((prev) => prev.map((d) => (d.id === editingDrive.id ? editingDrive : d)));
        setEditingDrive(null);
        setMsg({ ok: true, text: "Placement drive updated." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function toggleDriveStatus(drive: DriveRow) {
    const next = !drive.isActive;
    const res = await fetch("/api/ops/placements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_DRIVE", driveId: drive.id, isActive: next }),
    });
    if (res.ok) {
      setDrives((prev) => prev.map((d) => (d.id === drive.id ? { ...d, isActive: next } : d)));
    }
  }

  async function deleteDrive(driveId: string) {
    const res = await fetch(`/api/ops/placements?id=${encodeURIComponent(driveId)}`, { method: "DELETE" });
    if (res.ok) {
      setDrives((prev) => prev.filter((d) => d.id !== driveId));
      setMsg({ ok: true, text: "Placement drive removed." });
    }
  }

  async function updateAppStatus(driveId: string, applicationId: string, status: string) {
    const res = await fetch("/api/ops/placements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_APPLICATION", applicationId, status }),
    });
    if (res.ok) {
      setDrives((prev) =>
        prev.map((d) =>
          d.id === driveId
            ? { ...d, applications: d.applications.map((a) => (a.id === applicationId ? { ...a, status } : a)) }
            : d
        )
      );
    }
  }

  async function bulkUpdateStage(driveId: string, status: string) {
    const ids = selectedAppIds[driveId] ?? [];
    if (ids.length === 0) return;
    const res = await fetch("/api/ops/placements", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "BULK_UPDATE_APPLICATIONS", applicationIds: ids, status }),
    });
    if (res.ok) {
      setDrives((prev) =>
        prev.map((d) =>
          d.id === driveId
            ? { ...d, applications: d.applications.map((a) => (ids.includes(a.id) ? { ...a, status } : a)) }
            : d
        )
      );
      setSelectedAppIds((prev) => ({ ...prev, [driveId]: [] }));
      setMsg({ ok: true, text: `Updated ${ids.length} applicant(s) to ${status}.` });
    }
  }

  function toggleSelectApp(driveId: string, appId: string) {
    setSelectedAppIds((prev) => {
      const cur = prev[driveId] ?? [];
      return {
        ...prev,
        [driveId]: cur.includes(appId) ? cur.filter((id) => id !== appId) : [...cur, appId],
      };
    });
  }

  function exportDriveCsv(drive: DriveRow) {
    const rows = [
      ["Company", "Role", "Student Name", "Admission No", "Batch", "Status", "Applied Date"],
      ...drive.applications.map((a) => [
        drive.companyName,
        drive.roleTitle,
        a.studentName,
        a.admissionNumber,
        a.batch,
        a.status,
        a.appliedAt,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${drive.companyName.replace(/\s+/g, "_")}_Applicants.csv`;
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
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Active / Total Drives</p>
              <p className="text-2xl font-bold">
                {drives.filter((d) => d.isActive).length} / {drives.length}
              </p>
            </div>
            <Building2 className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Applicants / Campus Pool</p>
              <p className="text-2xl font-bold">
                {totalApps} / {eligibleCount}
              </p>
            </div>
            <Users className="h-7 w-7 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Shortlisted Stage</p>
              <p className="text-2xl font-bold text-amber-700">{shortlistedApps}</p>
            </div>
            <Badge variant="warning">Pipeline</Badge>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex justify-between items-center">
            <div>
              <p className="text-xs text-slate-500">Selected Offers</p>
              <p className="text-2xl font-bold text-emerald-700">{selectedApps}</p>
            </div>
            <Briefcase className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Create Drive */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Post New Placement Drive</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={createDrive} className="grid gap-3 sm:grid-cols-3">
            <Input
              placeholder="Company Name (e.g. TCS) *"
              required
              value={form.companyName}
              onChange={(e) => setForm({ ...form, companyName: e.target.value })}
            />
            <Input
              placeholder="Role (e.g. Software Engineer) *"
              required
              value={form.roleTitle}
              onChange={(e) => setForm({ ...form, roleTitle: e.target.value })}
            />
            <Input
              placeholder="CTC / Package (e.g. 8.5 LPA) *"
              required
              value={form.packageText}
              onChange={(e) => setForm({ ...form, packageText: e.target.value })}
            />
            <Input
              placeholder="Eligibility Criteria *"
              required
              value={form.eligibility}
              onChange={(e) => setForm({ ...form, eligibility: e.target.value })}
            />
            <Input
              type="date"
              required
              value={form.deadline}
              onChange={(e) => setForm({ ...form, deadline: e.target.value })}
            />
            <Button type="submit" disabled={busy}>
              <Plus className="h-4 w-4" /> Publish Drive
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Edit Drive Modal */}
      <ScreenModal
        open={Boolean(editingDrive)}
        onClose={() => setEditingDrive(null)}
        title={`Edit Drive: ${editingDrive?.companyName ?? ""}`}
        subtitle={editingDrive?.roleTitle}
        maxWidthClass="max-w-lg"
      >
        {editingDrive && (
          <form onSubmit={saveEditDrive} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Company Name</label>
              <Input
                required
                value={editingDrive.companyName}
                onChange={(e) => setEditingDrive({ ...editingDrive, companyName: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Role Title</label>
              <Input
                required
                value={editingDrive.roleTitle}
                onChange={(e) => setEditingDrive({ ...editingDrive, roleTitle: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Package (CTC)</label>
              <Input
                required
                value={editingDrive.packageText}
                onChange={(e) => setEditingDrive({ ...editingDrive, packageText: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Eligibility</label>
              <Input
                required
                value={editingDrive.eligibility}
                onChange={(e) => setEditingDrive({ ...editingDrive, eligibility: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">Application Deadline</label>
              <Input
                type="date"
                required
                value={editingDrive.deadline}
                onChange={(e) => setEditingDrive({ ...editingDrive, deadline: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-100">
              <Button type="button" variant="outline" onClick={() => setEditingDrive(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={busy}>
                {busy ? "Saving..." : "Save Drive"}
              </Button>
            </div>
          </form>
        )}
      </ScreenModal>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-full sm:w-auto">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              placeholder="Search company, role, package..."
              value={driveSearch}
              onChange={(e) => setDriveSearch(e.target.value)}
              className="pl-8 w-full sm:w-56"
            />
          </div>
          <Select
            value={driveFilter}
            onChange={(e) => setDriveFilter(e.target.value as "ALL" | "ACTIVE" | "CLOSED")}
            className="w-32"
          >
            <option value="ALL">All Drives</option>
            <option value="ACTIVE">Active</option>
            <option value="CLOSED">Closed</option>
          </Select>
          <Select value={appStageFilter} onChange={(e) => setAppStageFilter(e.target.value)} className="w-40">
            <option value="ALL">All Stages</option>
            <option value="APPLIED">APPLIED</option>
            <option value="SHORTLISTED">SHORTLISTED</option>
            <option value="SELECTED">SELECTED</option>
            <option value="REJECTED">REJECTED</option>
          </Select>
        </div>
      </div>

      {/* Drives List */}
      <div className="space-y-4">
        {filteredDrives.length === 0 ? (
          <Card>
            <CardContent className="p-6 text-sm text-slate-500">No placement drives match your filter.</CardContent>
          </Card>
        ) : (
          filteredDrives.map((d) => {
            const apps = d.applications.filter((a) => appStageFilter === "ALL" || a.status === appStageFilter);
            const selected = selectedAppIds[d.id] ?? [];
            const appliedCnt = d.applications.length;
            const shortCnt = d.applications.filter((a) => a.status === "SHORTLISTED").length;
            const selCnt = d.applications.filter((a) => a.status === "SELECTED").length;

            return (
              <Card key={d.id}>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>
                        {d.companyName} — {d.roleTitle}
                      </CardTitle>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {d.packageText} · {d.eligibility} · Deadline: {d.deadline}
                      </p>
                      <p className="text-[11px] font-medium text-indigo-700 mt-1">
                        Funnel: {appliedCnt} Applied → {shortCnt} Shortlisted → {selCnt} Selected
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {d.applications.length > 0 && (
                        <Button size="sm" variant="outline" onClick={() => exportDriveCsv(d)}>
                          <Download className="h-3.5 w-3.5" /> CSV
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => toggleDriveStatus(d)}>
                        {d.isActive ? "Close Drive" : "Reopen"}
                      </Button>
                      <Badge variant={d.isActive ? "success" : "warning"}>
                        {d.isActive ? "ACTIVE" : "CLOSED"}
                      </Badge>
                      <button
                        type="button"
                        onClick={() => setEditingDrive(d)}
                        className="p-1.5 text-slate-400 hover:text-indigo-600 cursor-pointer"
                        title="Edit Drive"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteDrive(d.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Delete Drive"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selected.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs">
                      <span className="font-semibold text-indigo-900">{selected.length} applicant(s) selected</span>
                      <div className="flex gap-1.5">
                        <Button size="sm" variant="outline" onClick={() => bulkUpdateStage(d.id, "SHORTLISTED")}>
                          Bulk Shortlist
                        </Button>
                        <Button size="sm" onClick={() => bulkUpdateStage(d.id, "SELECTED")}>
                          Bulk Select
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => bulkUpdateStage(d.id, "REJECTED")}>
                          Bulk Reject
                        </Button>
                      </div>
                    </div>
                  )}

                  <div className="divide-y divide-slate-100">
                    {apps.length === 0 ? (
                      <p className="py-2 text-xs text-slate-500">No student applications match this stage.</p>
                    ) : (
                      apps.map((a) => (
                        <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                          <label className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={selected.includes(a.id)}
                              onChange={() => toggleSelectApp(d.id, a.id)}
                            />
                            <div>
                              <span className="font-semibold text-slate-900">{a.studentName}</span>
                              <span className="ml-2 text-xs text-slate-500">
                                {a.admissionNumber} · {a.batch} · Applied {a.appliedAt}
                              </span>
                            </div>
                          </label>
                          <div className="flex items-center gap-2">
                            <Select
                              value={a.status}
                              onChange={(e) => updateAppStatus(d.id, a.id, e.target.value)}
                              className="w-36"
                            >
                              <option value="APPLIED">APPLIED</option>
                              <option value="SHORTLISTED">SHORTLISTED</option>
                              <option value="SELECTED">SELECTED</option>
                              <option value="REJECTED">REJECTED</option>
                            </Select>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
