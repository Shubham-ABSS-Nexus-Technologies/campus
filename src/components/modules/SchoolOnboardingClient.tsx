"use client";

import React, { useState } from "react";
import { Plus, Globe, CheckCircle2, XCircle } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

interface SchoolRow {
  id: string;
  name: string;
  slug: string;
  board: string;
  email: string;
  city: string | null;
  isActive: boolean;
  subscriptionPlan: string;
  enabledModules: string[];
  _count: { students: number; users: number };
}

export function SchoolOnboardingClient({ initialSchools }: { initialSchools: SchoolRow[] }) {
  const [schools, setSchools] = useState(initialSchools);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    slug: "",
    board: "CBSE",
    email: "",
    phone: "",
    city: "",
    adminName: "",
    adminEmail: "",
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/schools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      const refreshed = await fetch("/api/schools").then((r) => r.json());
      setSchools(refreshed.schools ?? []);
      setShowForm(false);
      setForm({ name: "", slug: "", board: "CBSE", email: "", phone: "", city: "", adminName: "", adminEmail: "" });
    }
    setLoading(false);
  }

  async function toggleActive(school: SchoolRow) {
    const res = await fetch("/api/schools", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: school.id, isActive: !school.isActive }),
    });
    if (res.ok) {
      setSchools((prev) =>
        prev.map((s) => (s.id === school.id ? { ...s, isActive: !s.isActive } : s))
      );
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Tenant Schools</CardTitle>
        <Button onClick={() => setShowForm(!showForm)} size="sm">
          <Plus className="h-4 w-4" />
          Onboard New School
        </Button>
      </CardHeader>
      <CardContent className="space-y-4">
        {showForm && (
          <form
            onSubmit={handleCreate}
            className="grid gap-3 rounded-xl border border-blue-200 bg-blue-50/40 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <Input
              placeholder="School Name"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              placeholder="Subdomain slug (e.g. oakridge)"
              required
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "") })}
            />
            <Select value={form.board} onChange={(e) => setForm({ ...form, board: e.target.value })}>
              <option value="CBSE">CBSE</option>
              <option value="ICSE">ICSE</option>
              <option value="STATE_BOARD">State Board</option>
              <option value="IB">IB</option>
            </Select>
            <Input
              placeholder="City"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
            />
            <Input
              type="email"
              placeholder="School Email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <Input
              placeholder="Phone"
              required
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
            <Input
              placeholder="Principal Name"
              required
              value={form.adminName}
              onChange={(e) => setForm({ ...form, adminName: e.target.value })}
            />
            <Input
              type="email"
              placeholder="Principal Login Email"
              required
              value={form.adminEmail}
              onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
            />
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading}>
                {loading ? "Provisioning..." : "Provision School & Nursery–12"}
              </Button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-3 pr-4">School</th>
                <th className="py-3 pr-4">Subdomain</th>
                <th className="py-3 pr-4">Board</th>
                <th className="py-3 pr-4">Students / Users</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {schools.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    <div>{s.name}</div>
                    <div className="text-xs text-slate-500">{s.city ?? s.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-blue-700 bg-blue-50 px-2 py-1 rounded">
                      <Globe className="h-3 w-3" />
                      {s.slug}.campuscore.app
                    </span>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge variant="outline">{s.board}</Badge>
                  </td>
                  <td className="py-3 pr-4 text-slate-600">
                    {s._count.students} students · {s._count.users} users
                  </td>
                  <td className="py-3 pr-4">
                    {s.isActive ? (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3 w-3" /> Active
                      </Badge>
                    ) : (
                      <Badge variant="danger">
                        <XCircle className="mr-1 h-3 w-3" /> Suspended
                      </Badge>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    <Button variant="outline" size="sm" onClick={() => toggleActive(s)}>
                      {s.isActive ? "Suspend" : "Activate"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
