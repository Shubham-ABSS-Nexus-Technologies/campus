"use client";

import React, { useState } from "react";
import { Save } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";

const ALL_MODULES = [
  "ACADEMICS",
  "ADMISSIONS",
  "ATTENDANCE",
  "FEES",
  "EXAMS",
  "COMMUNICATION",
  "TRANSPORT",
  "LIBRARY",
  "PAYROLL",
  "AI_ASSISTANT",
];

interface TenantRow {
  id: string;
  name: string;
  slug: string;
  subscriptionPlan: string;
  studentCap: number;
  subscriptionExpiresAt: string;
  enabledModules: string[];
  isActive: boolean;
  studentCount: number;
}

export function SuperAdminControlsClient({ initialSchools }: { initialSchools: TenantRow[] }) {
  const [schools, setSchools] = useState(initialSchools);
  const [msg, setMsg] = useState("");

  function updateLocal(id: string, patch: Partial<TenantRow>) {
    setSchools((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }

  function toggleModule(s: TenantRow, mod: string) {
    const exists = s.enabledModules.includes(mod);
    const next = exists
      ? s.enabledModules.filter((m) => m !== mod)
      : [...s.enabledModules, mod];
    updateLocal(s.id, { enabledModules: next });
  }

  async function saveSchool(s: TenantRow) {
    const res = await fetch("/api/schools", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: s.id,
        isActive: s.isActive,
        subscriptionPlan: s.subscriptionPlan,
        studentCap: Number(s.studentCap),
        subscriptionExpiresAt: s.subscriptionExpiresAt || null,
        enabledModules: s.enabledModules,
      }),
    });
    if (res.ok) {
      setMsg(`Saved SaaS configuration for ${s.name}.`);
    }
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}
      {schools.map((s) => (
        <Card key={s.id}>
          <CardHeader className="flex-wrap">
            <div>
              <CardTitle>{s.name}</CardTitle>
              <p className="text-xs text-slate-500">
                {s.slug}.campuscore.app · {s.studentCount} / {s.studentCap} students
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant={s.isActive ? "success" : "danger"}>
                {s.isActive ? "Active" : "Suspended"}
              </Badge>
              <Button
                size="sm"
                variant="outline"
                onClick={() => updateLocal(s.id, { isActive: !s.isActive })}
              >
                {s.isActive ? "Suspend" : "Activate"}
              </Button>
              <Button size="sm" onClick={() => saveSchool(s)}>
                <Save className="h-4 w-4" /> Save Changes
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">Subscription Tier</label>
                <Select
                  value={s.subscriptionPlan}
                  onChange={(e) => updateLocal(s.id, { subscriptionPlan: e.target.value })}
                >
                  <option value="STARTER">Starter</option>
                  <option value="GROWTH">Growth</option>
                  <option value="ENTERPRISE">Enterprise</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Active Student Cap</label>
                <Input
                  type="number"
                  value={s.studentCap}
                  onChange={(e) => updateLocal(s.id, { studentCap: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Subscription Expiry</label>
                <Input
                  type="date"
                  value={s.subscriptionExpiresAt}
                  onChange={(e) => updateLocal(s.id, { subscriptionExpiresAt: e.target.value })}
                />
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold text-slate-600">Enabled SaaS Modules</p>
              <div className="flex flex-wrap gap-1.5">
                {ALL_MODULES.map((mod) => {
                  const enabled = s.enabledModules.includes(mod);
                  return (
                    <button
                      key={mod}
                      type="button"
                      onClick={() => toggleModule(s, mod)}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer ${
                        enabled
                          ? "border-blue-600 bg-blue-50 text-blue-700"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      {mod}
                    </button>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
