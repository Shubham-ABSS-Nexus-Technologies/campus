"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

export function SchoolSettingsClient({
  initial,
}: {
  initial: {
    name: string;
    address: string;
    affiliationNo: string;
    logoUrl: string;
    principalSignature: string;
    phone: string;
    email: string;
  };
}) {
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/school/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) setMsg("School branding & settings saved (AuditLog recorded).");
  }

  return (
    <Card>
      <CardHeader><CardTitle>Institution Details</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={save} className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-xs font-semibold text-slate-600">School Name</label>
            <Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Affiliation Number</label>
            <Input value={form.affiliationNo} onChange={(e) => setForm({ ...form, affiliationNo: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Official Email</label>
            <Input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Official Phone</label>
            <Input required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="text-xs font-semibold text-slate-600">Campus Address</label>
            <Input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Logo URL</label>
            <Input placeholder="https://..." value={form.logoUrl} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} />
          </div>
          <div>
            <label className="text-xs font-semibold text-slate-600">Principal Signature Text</label>
            <Input value={form.principalSignature} onChange={(e) => setForm({ ...form, principalSignature: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between">
            {msg && <span className="text-xs font-medium text-emerald-700">{msg}</span>}
            <Button type="submit" className="ml-auto"><Save className="h-4 w-4" /> Save Branding</Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
