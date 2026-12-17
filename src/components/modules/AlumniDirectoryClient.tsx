"use client";

import React, { useState } from "react";
import { GraduationCap, Search } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

interface AlumniRow {
  id: string;
  name: string;
  graduationYear: number;
  lastClassOrProgram: string;
  currentOrganization: string;
  designation: string;
  city: string;
}

export function AlumniDirectoryClient({
  isOwnAlumni,
  initialAlumni,
}: {
  isOwnAlumni: boolean;
  initialAlumni: AlumniRow[];
}) {
  const [query, setQuery] = useState("");
  const [form, setForm] = useState({ currentOrganization: "", designation: "", city: "", linkedinUrl: "" });

  const filtered = initialAlumni.filter(
    (a) =>
      a.name.toLowerCase().includes(query.toLowerCase()) ||
      a.lastClassOrProgram.toLowerCase().includes(query.toLowerCase()) ||
      a.currentOrganization.toLowerCase().includes(query.toLowerCase())
  );

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/alumni", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) window.location.reload();
  }

  return (
    <div className="space-y-6">
      {isOwnAlumni && (
        <Card>
          <CardHeader><CardTitle>Update My Alumni Career Profile</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-4">
              <Input placeholder="Company / University" value={form.currentOrganization} onChange={(e) => setForm({ ...form, currentOrganization: e.target.value })} />
              <Input placeholder="Designation / Degree" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
              <Input placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              <Button type="submit">Save Profile</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
        <Input placeholder="Search alumni by name, batch, or organization..." value={query} onChange={(e) => setQuery(e.target.value)} className="pl-9" />
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><GraduationCap className="h-5 w-5 text-indigo-600" /> Alumni Network ({filtered.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No graduated alumni records yet.</p>
          ) : (
            filtered.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{a.name}</p>
                  <p className="text-xs text-slate-500">
                    {a.lastClassOrProgram} · {a.currentOrganization || "Alumni"} {a.designation ? `(${a.designation})` : ""} {a.city ? `· ${a.city}` : ""}
                  </p>
                </div>
                <Badge variant="outline">Batch {a.graduationYear}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
