"use client";

import React, { useState } from "react";
import { BookOpen, ExternalLink, Plus } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { FileUploadButton } from "@/components/ui/FileUploadButton";

interface MaterialRow {
  id: string;
  title: string;
  materialType: string;
  fileUrl: string;
  className: string;
  subjectName: string;
  createdAt: string;
}

export function TeacherMaterialsClient({
  classes,
  subjects,
  initialMaterials,
}: {
  classes: Array<{ id: string; name: string }>;
  subjects: Array<{ id: string; name: string }>;
  initialMaterials: MaterialRow[];
}) {
  const [form, setForm] = useState({
    classLevelId: classes[0]?.id ?? "",
    subjectId: subjects[0]?.id ?? "",
    title: "",
    description: "",
    materialType: "NOTES",
    fileUrl: "",
  });
  const [saving, setSaving] = useState(false);

  async function saveMaterial(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/materials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) window.location.reload();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Upload Study Material / Syllabus</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={saveMaterial} className="grid gap-3 sm:grid-cols-3">
            <Input placeholder="Title (e.g. Chapter 4 Notes)" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            <Select value={form.classLevelId} onChange={(e) => setForm({ ...form, classLevelId: e.target.value })}>
              {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
            <Select value={form.subjectId} onChange={(e) => setForm({ ...form, subjectId: e.target.value })}>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
            </Select>
            <Select value={form.materialType} onChange={(e) => setForm({ ...form, materialType: e.target.value })}>
              <option value="NOTES">Notes</option>
              <option value="SYLLABUS">Syllabus</option>
              <option value="WORKSHEET">Worksheet</option>
              <option value="REFERENCE_LINK">Reference Link</option>
            </Select>
            <Input placeholder="File URL or paste link" required value={form.fileUrl} onChange={(e) => setForm({ ...form, fileUrl: e.target.value })} />
            <FileUploadButton onUploaded={(url) => setForm((f) => ({ ...f, fileUrl: url }))} />
            <Input placeholder="Short description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="sm:col-span-2" />
            <Button type="submit" disabled={saving}><Plus className="h-4 w-4" /> Publish Material</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-indigo-600" /> Uploaded Materials ({initialMaterials.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {initialMaterials.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">No study materials uploaded yet.</p>
          ) : (
            initialMaterials.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{m.title}</p>
                  <p className="text-xs text-slate-500">{m.className} · {m.subjectName} · {new Date(m.createdAt).toLocaleDateString("en-IN")}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{m.materialType}</Badge>
                  <a href={m.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
                    Open <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
