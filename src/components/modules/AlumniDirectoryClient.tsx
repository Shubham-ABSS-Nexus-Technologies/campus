"use client";

import React, { useMemo, useState } from "react";
import { Building2, Download, Edit3, ExternalLink, GraduationCap, MapPin, Plus, Search, Trash2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { ScreenModal } from "@/components/ui/ScreenModal";
import { useDebounce } from "@/hooks/useDebounce";

interface AlumniRow {
  id: string;
  name: string;
  graduationYear: number;
  lastClassOrProgram: string;
  currentOrganization: string;
  designation: string;
  city: string;
  linkedinUrl: string;
}

export function AlumniDirectoryClient({
  isAdmin,
  isOwnAlumni,
  ownProfile,
  initialAlumni,
}: {
  isAdmin: boolean;
  isOwnAlumni: boolean;
  ownProfile: { currentOrganization: string; designation: string; city: string; linkedinUrl: string } | null;
  initialAlumni: AlumniRow[];
}) {
  const [alumni, setAlumni] = useState(initialAlumni);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 200);
  const [yearFilter, setYearFilter] = useState("ALL");
  const [cityFilter, setCityFilter] = useState("ALL");

  const [form, setForm] = useState(
    ownProfile ?? { currentOrganization: "", designation: "", city: "", linkedinUrl: "" }
  );
  const [addForm, setAddForm] = useState({
    name: "",
    email: "",
    graduationYear: String(new Date().getFullYear() - 1),
    lastClassOrProgram: "Class 12 Science",
    currentOrganization: "",
    designation: "",
    city: "",
    linkedinUrl: "",
  });
  const [editing, setEditing] = useState<AlumniRow | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const years = useMemo(
    () => ["ALL", ...Array.from(new Set(alumni.map((a) => String(a.graduationYear)))).sort().reverse()],
    [alumni]
  );
  const cities = useMemo(
    () => ["ALL", ...Array.from(new Set(alumni.map((a) => a.city).filter(Boolean))).sort()],
    [alumni]
  );

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    return alumni.filter((a) => {
      if (yearFilter !== "ALL" && String(a.graduationYear) !== yearFilter) return false;
      if (cityFilter !== "ALL" && a.city !== cityFilter) return false;
      if (!q) return true;
      return `${a.name} ${a.lastClassOrProgram} ${a.currentOrganization} ${a.designation} ${a.city}`
        .toLowerCase()
        .includes(q);
    });
  }, [alumni, debouncedQuery, yearFilter, cityFilter]);

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/alumni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setMsg({ ok: true, text: "Your alumni career profile has been updated." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function addAlumni(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/alumni", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ADD_ALUMNI", ...addForm }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ ok: false, text: data.error ?? "Failed to add alumni." });
        return;
      }
      setAlumni((prev) => [data.alumni, ...prev]);
      setAddForm({
        name: "",
        email: "",
        graduationYear: addForm.graduationYear,
        lastClassOrProgram: addForm.lastClassOrProgram,
        currentOrganization: "",
        designation: "",
        city: "",
        linkedinUrl: "",
      });
      setMsg({ ok: true, text: `Added ${data.alumni.name} to alumni network.` });
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setBusy(true);
    try {
      const res = await fetch("/api/alumni", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editing),
      });
      if (res.ok) {
        setAlumni((prev) => prev.map((a) => (a.id === editing.id ? editing : a)));
        setEditing(null);
        setMsg({ ok: true, text: "Alumni record updated." });
      }
    } finally {
      setBusy(false);
    }
  }

  async function deleteAlumni(id: string) {
    const res = await fetch(`/api/alumni?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) {
      setAlumni((prev) => prev.filter((a) => a.id !== id));
      setMsg({ ok: true, text: "Alumni profile removed." });
    }
  }

  function exportCsv() {
    const rows = [
      ["Name", "Batch Year", "Program/Class", "Organization", "Designation", "City", "LinkedIn"],
      ...filtered.map((a) => [
        a.name,
        a.graduationYear,
        a.lastClassOrProgram,
        a.currentOrganization,
        a.designation,
        a.city,
        a.linkedinUrl,
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `Alumni_Directory_${new Date().toISOString().slice(0, 10)}.csv`;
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
              <p className="text-xs text-slate-500">Registered Alumni</p>
              <p className="text-2xl font-bold text-slate-900">{alumni.length}</p>
            </div>
            <GraduationCap className="h-7 w-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Graduated Batches</p>
              <p className="text-2xl font-bold text-blue-700">{Math.max(0, years.length - 1)}</p>
            </div>
            <Building2 className="h-7 w-7 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">Cities Represented</p>
              <p className="text-2xl font-bold text-emerald-700">{Math.max(0, cities.length - 1)}</p>
            </div>
            <MapPin className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {isOwnAlumni && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Update My Alumni Career Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveProfile} className="grid gap-3 sm:grid-cols-5">
              <Input
                placeholder="Company / University"
                value={form.currentOrganization}
                onChange={(e) => setForm({ ...form, currentOrganization: e.target.value })}
              />
              <Input
                placeholder="Designation / Degree"
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
              />
              <Input
                placeholder="City"
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
              <Input
                placeholder="LinkedIn URL"
                value={form.linkedinUrl}
                onChange={(e) => setForm({ ...form, linkedinUrl: e.target.value })}
              />
              <Button type="submit" disabled={busy}>
                Save Profile
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {isAdmin && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4 text-indigo-600" /> Add Graduated Alumni Member
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={addAlumni} className="grid gap-2.5 sm:grid-cols-4">
              <Input
                placeholder="Full Name *"
                required
                value={addForm.name}
                onChange={(e) => setAddForm({ ...addForm, name: e.target.value })}
              />
              <Input
                type="email"
                placeholder="Email *"
                required
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
              />
              <Input
                type="number"
                placeholder="Graduation Year"
                required
                value={addForm.graduationYear}
                onChange={(e) => setAddForm({ ...addForm, graduationYear: e.target.value })}
              />
              <Input
                placeholder="Last Class / Program"
                required
                value={addForm.lastClassOrProgram}
                onChange={(e) => setAddForm({ ...addForm, lastClassOrProgram: e.target.value })}
              />
              <Input
                placeholder="Current Company / College"
                value={addForm.currentOrganization}
                onChange={(e) => setAddForm({ ...addForm, currentOrganization: e.target.value })}
              />
              <Input
                placeholder="Role / Degree"
                value={addForm.designation}
                onChange={(e) => setAddForm({ ...addForm, designation: e.target.value })}
              />
              <Input
                placeholder="City"
                value={addForm.city}
                onChange={(e) => setAddForm({ ...addForm, city: e.target.value })}
              />
              <Button type="submit" disabled={busy}>
                <Plus className="h-4 w-4" /> Add Alumni
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <ScreenModal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title={`Edit Alumni: ${editing?.name ?? ""}`}
        subtitle={editing?.lastClassOrProgram}
        maxWidthClass="max-w-lg"
      >
        {editing && (
          <form onSubmit={saveEdit} className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Graduation Year</label>
              <Input
                type="number"
                value={editing.graduationYear}
                onChange={(e) => setEditing({ ...editing, graduationYear: Number(e.target.value) || 2025 })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Last Class / Program</label>
              <Input
                value={editing.lastClassOrProgram}
                onChange={(e) => setEditing({ ...editing, lastClassOrProgram: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Current Organization</label>
              <Input
                placeholder="Organization"
                value={editing.currentOrganization}
                onChange={(e) => setEditing({ ...editing, currentOrganization: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Designation</label>
              <Input
                placeholder="Designation"
                value={editing.designation}
                onChange={(e) => setEditing({ ...editing, designation: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-xs font-semibold text-slate-600">City</label>
              <Input
                placeholder="City"
                value={editing.city}
                onChange={(e) => setEditing({ ...editing, city: e.target.value })}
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

      <Card>
        <CardHeader className="flex-wrap gap-3">
          <CardTitle className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-indigo-600" /> Alumni Network ({filtered.length})
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-auto">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                placeholder="Search name, company, city..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="pl-8 w-full sm:w-52"
              />
            </div>
            <Select value={yearFilter} onChange={(e) => setYearFilter(e.target.value)} className="w-32">
              {years.map((y) => (
                <option key={y} value={y}>
                  {y === "ALL" ? "All Batches" : `Batch ${y}`}
                </option>
              ))}
            </Select>
            <Select value={cityFilter} onChange={(e) => setCityFilter(e.target.value)} className="w-32">
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c === "ALL" ? "All Cities" : c}
                </option>
              ))}
            </Select>
            <Button size="sm" variant="outline" onClick={exportCsv}>
              <Download className="h-3.5 w-3.5" /> CSV
            </Button>
          </div>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {filtered.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No alumni records match your filter.</p>
          ) : (
            filtered.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{a.name}</p>
                  <p className="text-xs text-slate-500">
                    {a.lastClassOrProgram} · {a.currentOrganization || "Alumni"}{" "}
                    {a.designation ? `(${a.designation})` : ""} {a.city ? `· ${a.city}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {a.linkedinUrl && (
                    <a
                      href={a.linkedinUrl.startsWith("http") ? a.linkedinUrl : `https://${a.linkedinUrl}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                    >
                      LinkedIn <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  <Badge variant="outline">Batch {a.graduationYear}</Badge>
                  {isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => setEditing(a)}
                        className="p-1 text-slate-400 hover:text-indigo-600 cursor-pointer"
                        title="Edit Alumni"
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAlumni(a.id)}
                        className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Delete Alumni"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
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
