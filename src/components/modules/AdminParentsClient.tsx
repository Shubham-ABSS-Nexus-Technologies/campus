"use client";

import React, { useMemo, useState } from "react";
import { UserPlus, Users, Search } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Select } from "@/components/ui/primitives";
import { useDebounce } from "@/hooks/useDebounce";

interface ParentRow {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string;
  occupation: string | null;
  isActive: boolean;
  children: Array<{ id: string; name: string; classLabel: string; relationship: string }>;
}

export function AdminParentsClient({
  initialParents,
  students,
}: {
  initialParents: ParentRow[];
  students: Array<{ id: string; label: string }>;
}) {
  const [parents, setParents] = useState(initialParents);
  const [query, setQuery] = useState("");
  const debouncedQuery = useDebounce(query, 200);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [occupation, setOccupation] = useState("");
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [relationship, setRelationship] = useState("FATHER");
  const [msg, setMsg] = useState("");

  const filtered = useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    if (!q) return parents;
    return parents.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.children.some((c) => c.name.toLowerCase().includes(q))
    );
  }, [parents, debouncedQuery]);

  async function registerParent(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/parents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, occupation, studentId, relationship }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg("Parent registered & linked. A temporary password will be generated and sent to the user. They must change it at first login.");
      setName("");
      setEmail("");
      setPhone("");
      setOccupation("");
      window.location.reload();
    } else {
      setMsg(data.error ?? "Failed to register parent.");
    }
  }

  async function toggleStatus(p: ParentRow) {
    const res = await fetch("/api/parents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: p.userId, isActive: !p.isActive }),
    });
    if (res.ok) {
      setParents((prev) =>
        prev.map((row) => (row.id === p.id ? { ...row, isActive: !row.isActive } : row))
      );
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Parent Directory &amp; Accounts</h1>
        <p className="text-sm text-slate-500">
          Register parents, link multiple children under one guardian account, and manage portal access.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex-wrap">
            <CardTitle className="flex items-center gap-2">
              <Users className="h-5 w-5 text-red-600" />
              Registered Parents ({filtered.length})
            </CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input
                className="pl-9 h-9 text-xs"
                placeholder="Search parent or student..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {filtered.length > 0 ? (
              filtered.map((p) => (
                <div key={p.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{p.name}</span>
                      <Badge variant={p.isActive ? "success" : "danger"}>
                        {p.isActive ? "Active" : "Inactive"}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {p.email} {p.phone ? `· ${p.phone}` : ""} {p.occupation ? `· ${p.occupation}` : ""}
                    </p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {p.children.map((c) => (
                        <Badge key={c.id} variant="outline">
                          {c.name} ({c.classLabel} · {c.relationship})
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => toggleStatus(p)}>
                    {p.isActive ? "Deactivate" : "Activate"}
                  </Button>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No parents found.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <UserPlus className="h-4 w-4 text-red-600" />
              Register / Link Parent
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={registerParent} className="space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Parent Name</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} placeholder="Mr. Rajesh Sharma" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Email</label>
                <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="parent@example.com" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Phone</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91-98..." />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Occupation</label>
                <Input value={occupation} onChange={(e) => setOccupation(e.target.value)} placeholder="Business / Engineer" />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Link to Student</label>
                <Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>{s.label}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Relationship</label>
                <Select value={relationship} onChange={(e) => setRelationship(e.target.value)}>
                  <option value="FATHER">Father</option>
                  <option value="MOTHER">Mother</option>
                  <option value="GUARDIAN">Guardian</option>
                </Select>
              </div>
              <Button type="submit" className="w-full">Save &amp; Link Parent</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
