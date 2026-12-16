"use client";

import React, { useState } from "react";
import { Briefcase, Building2, Download, Plus, Users } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";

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
  const [form, setForm] = useState({
    companyName: "",
    roleTitle: "",
    packageText: "",
    eligibility: "CGPA >= 7.0, No active backlogs",
    deadline: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
  });

  const totalApps = drives.reduce((s, d) => s + d.applications.length, 0);
  const selectedApps = drives.reduce(
    (s, d) => s + d.applications.filter((a) => a.status === "SELECTED").length,
    0
  );

  async function createDrive(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/ops/placements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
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
      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Active Drives</p><p className="text-2xl font-bold">{drives.filter((d) => d.isActive).length}</p></div><Building2 className="h-7 w-7 text-indigo-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Total Applicants / Campus Pool</p><p className="text-2xl font-bold">{totalApps} / {eligibleCount}</p></div><Users className="h-7 w-7 text-blue-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Selected Offers</p><p className="text-2xl font-bold text-emerald-700">{selectedApps}</p></div><Briefcase className="h-7 w-7 text-emerald-600" /></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Post New Placement Drive</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={createDrive} className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Company Name (e.g. TCS)" required value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
            <Input placeholder="Role (e.g. Software Engineer)" required value={form.roleTitle} onChange={(e) => setForm({ ...form, roleTitle: e.target.value })} />
            <Input placeholder="CTC / Package (e.g. 8.5 LPA)" required value={form.packageText} onChange={(e) => setForm({ ...form, packageText: e.target.value })} />
            <Input placeholder="Eligibility Criteria" required value={form.eligibility} onChange={(e) => setForm({ ...form, eligibility: e.target.value })} />
            <Input type="date" required value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
            <Button type="submit"><Plus className="h-4 w-4" /> Publish Drive</Button>
          </form>
        </CardContent>
      </Card>

      <div className="space-y-4">
        {drives.length === 0 ? (
          <Card><CardContent className="p-6 text-sm text-slate-500">No placement drives created yet.</CardContent></Card>
        ) : (
          drives.map((d) => (
            <Card key={d.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{d.companyName} — {d.roleTitle}</CardTitle>
                    <p className="text-xs text-slate-500">{d.packageText} · {d.eligibility} · Deadline: {d.deadline}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {d.applications.length > 0 && (
                      <Button size="sm" variant="outline" onClick={() => exportDriveCsv(d)}>
                        <Download className="h-3.5 w-3.5" /> Export CSV
                      </Button>
                    )}
                    <Badge variant={d.isActive ? "success" : "warning"}>{d.isActive ? "ACTIVE" : "CLOSED"}</Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="divide-y divide-slate-100">
                {d.applications.length === 0 ? (
                  <p className="py-2 text-xs text-slate-500">No student applications yet for this drive.</p>
                ) : (
                  d.applications.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div>
                        <span className="font-semibold text-slate-900">{a.studentName}</span>
                        <span className="ml-2 text-xs text-slate-500">{a.admissionNumber} · {a.batch} · Applied {a.appliedAt}</span>
                      </div>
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
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
