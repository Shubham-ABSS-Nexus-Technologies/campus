"use client";

import React, { useState } from "react";
import { ArrowRight, GraduationCap } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Select } from "@/components/ui/primitives";

interface SectionOption {
  id: string;
  label: string;
}

interface StudentRow {
  id: string;
  name: string;
  admissionNumber: string;
  rollNumber: number;
  sectionId: string;
}

export function PromotionWizardClient({
  sections,
  students,
}: {
  sections: SectionOption[];
  students: StudentRow[];
}) {
  const [sourceSectionId, setSourceSectionId] = useState(sections[0]?.id ?? "");
  const [targetSectionId, setTargetSectionId] = useState(sections[1]?.id ?? "GRADUATE_TO_ALUMNI");
  const filtered = students.filter((s) => s.sectionId === sourceSectionId);
  const [selected, setSelected] = useState<Set<string>>(() => new Set(filtered.map((s) => s.id)));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");

  function handleSourceChange(nextId: string) {
    setSourceSectionId(nextId);
    const list = students.filter((s) => s.sectionId === nextId);
    setSelected(new Set(list.map((s) => s.id)));
  }

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function runPromotion() {
    if (selected.size === 0) return;
    setBusy(true);
    setMsg("");
    try {
      const res = await fetch("/api/admin/promotion", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentIds: Array.from(selected),
          targetSectionId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setMsg(`Successfully processed ${data.count} student(s) (${data.mode}). Refreshing...`);
        window.location.reload();
      } else {
        setMsg(data.error ?? "Promotion failed.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <Card>
        <CardHeader><CardTitle>1. Select Source &amp; Target Batch</CardTitle></CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3 items-end">
          <div>
            <label className="text-xs font-semibold text-slate-600">Source Class / Section</label>
            <Select value={sourceSectionId} onChange={(e) => handleSourceChange(e.target.value)} className="mt-1">
              {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Target Class / Action</label>
            <Select value={targetSectionId} onChange={(e) => setTargetSectionId(e.target.value)} className="mt-1">
              {sections.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              <option value="GRADUATE_TO_ALUMNI">GRADUATE TO ALUMNI</option>
            </Select>
          </div>
          <Button onClick={runPromotion} disabled={busy || selected.size === 0}>
            <GraduationCap className="h-4 w-4" />
            {busy ? "Processing..." : `Promote / Graduate (${selected.size})`}
            <ArrowRight className="h-4 w-4" />
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>2. Review Students ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No active students in the selected source class.</p>
          ) : (
            filtered.map((s) => (
              <label key={s.id} className="flex items-center justify-between py-2.5 text-sm cursor-pointer">
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selected.has(s.id)}
                    onChange={() => toggle(s.id)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span className="font-medium text-slate-900">{s.name}</span>
                </div>
                <span className="text-xs font-mono text-slate-500">{s.admissionNumber} · Roll {s.rollNumber}</span>
              </label>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
