"use client";

import React, { useState } from "react";
import { ArrowUpRight, Upload } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Select, Badge } from "@/components/ui/primitives";

export function StudentLifecycleClient({
  students,
  sections,
}: {
  students: Array<{ id: string; name: string; admissionNumber: string; rollNumber: number; className: string; sectionId: string }>;
  sections: Array<{ id: string; label: string }>;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetSectionId, setTargetSectionId] = useState(sections[1]?.id ?? sections[0]?.id ?? "");
  const [csvSectionId, setCsvSectionId] = useState(sections[0]?.id ?? "");
  const [csvText, setCsvText] = useState(
    "firstName,lastName,email,dob,gender,bloodGroup\nKaran,Verma,karan.v@sunrise.com,2012-04-12,MALE,A+\nIshita,Bose,ishita.b@sunrise.com,2012-08-19,FEMALE,B+"
  );
  const [msg, setMsg] = useState("");

  const previewRows = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(1)
    .map((line, i) => {
      const cols = line.split(",").map((c) => c.trim());
      const valid = Boolean(cols[0] && cols[1] && cols[2]?.includes("@") && cols[3]);
      return { row: i + 2, cols, valid };
    });

  function toggleStudent(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function promoteSelected() {
    if (selectedIds.length === 0) return;
    const res = await fetch("/api/students/promote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentIds: selectedIds, targetSectionId }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Promoted ${data.promotedCount} student(s) & updated AuditLog.`);
      window.location.reload();
    }
  }

  async function runImport() {
    const res = await fetch("/api/students/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sectionId: csvSectionId, csvText }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Imported ${data.importedCount} student(s).`);
      window.location.reload();
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      {/* Batch Promotion */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle>Batch Class Promotion ({selectedIds.length} selected)</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={targetSectionId} onChange={(e) => setTargetSectionId(e.target.value)} className="w-60">
              {sections.map((s) => <option key={s.id} value={s.id}>Promote to: {s.label}</option>)}
            </Select>
            <Button size="sm" onClick={promoteSelected} disabled={selectedIds.length === 0}>
              <ArrowUpRight className="h-4 w-4" /> Promote Selected
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {students.map((s) => {
              const checked = selectedIds.includes(s.id);
              return (
                <label
                  key={s.id}
                  className={`flex items-center justify-between rounded-lg border p-3 text-xs cursor-pointer ${
                    checked ? "border-blue-600 bg-blue-50/50" : "border-slate-200"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <input type="checkbox" checked={checked} onChange={() => toggleStudent(s.id)} />
                    <div>
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-slate-500">{s.admissionNumber}</p>
                    </div>
                  </div>
                  <Badge variant="outline">{s.className} #{s.rollNumber}</Badge>
                </label>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* CSV Import with Validation Preview */}
      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle>Bulk CSV Import with Validation Preview</CardTitle>
          <Select value={csvSectionId} onChange={(e) => setCsvSectionId(e.target.value)} className="w-60">
            {sections.map((s) => <option key={s.id} value={s.id}>Target: {s.label}</option>)}
          </Select>
        </CardHeader>
        <CardContent className="space-y-4">
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            className="w-full rounded-lg border border-slate-200 p-3 font-mono text-xs"
          />
          <div className="space-y-1">
            {previewRows.map((pr) => (
              <div key={pr.row} className="flex items-center justify-between text-xs border-b border-slate-100 py-1">
                <span>Row {pr.row}: {pr.cols.join(" | ")}</span>
                <Badge variant={pr.valid ? "success" : "danger"}>{pr.valid ? "Valid" : "Invalid"}</Badge>
              </div>
            ))}
          </div>
          <Button onClick={runImport}>
            <Upload className="h-4 w-4" /> Import Validated Rows
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
