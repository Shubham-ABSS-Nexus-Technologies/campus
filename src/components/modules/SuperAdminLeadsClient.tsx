"use client";

import React, { useState } from "react";
import { Rocket, Search } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

interface LeadRow {
  id: string;
  schoolName: string;
  contactName: string;
  designation: string;
  phone: string;
  email: string;
  city: string;
  board: string;
  studentCount: number;
  status: string;
  notes: string;
  createdAt: string;
}

export function SuperAdminLeadsClient({ initialLeads }: { initialLeads: LeadRow[] }) {
  const [leads, setLeads] = useState(initialLeads);
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");

  const filtered = leads.filter((l) => {
    const matchStatus = !statusFilter || l.status === statusFilter;
    const matchSearch =
      !search ||
      `${l.schoolName} ${l.contactName} ${l.city}`.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  async function updateLead(id: string, status: string, notes?: string) {
    const res = await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status, notes }),
    });
    if (res.ok) {
      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, status, ...(notes !== undefined ? { notes } : {}) } : l))
      );
      setMsg("Lead updated.");
    }
  }

  async function convertToTenant(lead: LeadRow) {
    setMsg("");
    const res = await fetch("/api/leads", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: lead.id, action: "CONVERT" }),
    });
    const data = await res.json();
    if (res.ok && data.school) {
      setLeads((prev) => prev.map((l) => (l.id === lead.id ? { ...l, status: "CONVERTED" } : l)));
      setMsg(`Converted! Subdomain provisioned: ${data.school.slug}.campuscore.app (Admin: ${lead.email})`);
    } else {
      setMsg(data.error ?? "Conversion failed");
    }
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}

      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle>Inbound Leads ({filtered.length})</CardTitle>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
              <Input placeholder="Search school or city..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8 w-52" />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-44">
              <option value="">All Statuses</option>
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="DEMO_SCHEDULED">Demo Scheduled</option>
              <option value="CONVERTED">Converted</option>
              <option value="LOST">Lost</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">School &amp; City</th>
                  <th className="py-2 pr-4">Contact</th>
                  <th className="py-2 pr-4">Strength</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 text-right">Convert</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((l) => (
                  <tr key={l.id}>
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-900">{l.schoolName}</div>
                      <div className="text-xs text-slate-500">{l.city} · {l.board} · {l.createdAt}</div>
                    </td>
                    <td className="py-3 pr-4 text-xs">
                      <div className="font-medium text-slate-800">{l.contactName} ({l.designation})</div>
                      <div className="text-slate-500">{l.phone} · {l.email}</div>
                    </td>
                    <td className="py-3 pr-4 font-medium">{l.studentCount}</td>
                    <td className="py-3 pr-4">
                      <Select
                        value={l.status}
                        disabled={l.status === "CONVERTED"}
                        onChange={(e) => updateLead(l.id, e.target.value)}
                        className="h-8 text-xs w-40"
                      >
                        <option value="NEW">NEW</option>
                        <option value="CONTACTED">CONTACTED</option>
                        <option value="DEMO_SCHEDULED">DEMO_SCHEDULED</option>
                        <option value="CONVERTED">CONVERTED</option>
                        <option value="LOST">LOST</option>
                      </Select>
                    </td>
                    <td className="py-3 text-right">
                      {l.status === "CONVERTED" ? (
                        <Badge variant="success">Converted</Badge>
                      ) : (
                        <Button size="sm" onClick={() => convertToTenant(l)}>
                          <Rocket className="h-3.5 w-3.5" /> Convert to Tenant
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
