"use client";

import React, { useState } from "react";
import { Save, Trash2, AlertTriangle } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { getAppDomain } from "@/lib/host";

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
  const [errMsg, setErrMsg] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<TenantRow | null>(null);
  const [confirmSlug, setConfirmSlug] = useState("");
  const [deleting, setDeleting] = useState(false);

  const domain = getAppDomain();
  const displayDomain = domain === "localhost" ? "campuscore.website" : domain;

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
    setErrMsg("");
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

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setErrMsg("");
    setMsg("");
    setDeleting(true);
    try {
      const res = await fetch("/api/schools", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: deleteTarget.id,
          confirmSlug,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrMsg(data.error ?? "Failed to delete school.");
        return;
      }
      setSchools((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      setMsg(`Permanently deleted "${deleteTarget.name}" (${deleteTarget.slug}) and all its data.`);
      setDeleteTarget(null);
      setConfirmSlug("");
    } catch {
      setErrMsg("Network error while deleting school.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      {msg && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-4 py-2 text-xs font-medium text-emerald-800">
          {msg}
        </div>
      )}
      {errMsg && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-2 text-xs font-medium text-red-700">
          {errMsg}
        </div>
      )}
      {schools.map((s) => (
        <Card key={s.id}>
          <CardHeader className="flex-wrap">
            <div>
              <CardTitle>{s.name}</CardTitle>
              <p className="text-xs text-slate-500">
                {s.slug}.{displayDomain} · {s.studentCount} / {s.studentCap} students
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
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
              <Button
                size="sm"
                variant="destructive"
                onClick={() => {
                  setDeleteTarget(s);
                  setConfirmSlug("");
                  setErrMsg("");
                }}
              >
                <Trash2 className="h-4 w-4" /> Delete
              </Button>
            </div>
          </CardHeader>
          {deleteTarget?.id === s.id && (
            <div className="mx-5 mb-3 rounded-lg border border-red-200 bg-red-50 p-4 space-y-3">
              <div className="flex items-start gap-2 text-xs text-red-800">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                <div>
                  <p className="font-bold">Permanent Deletion Warning</p>
                  <p>
                    This will permanently delete <strong>{s.name}</strong> and ALL its users,
                    students, staff, fee invoices, exam marks, LMS courses, and logs. Type{" "}
                    <code className="rounded bg-red-100 px-1 py-0.5 font-mono font-semibold">
                      {s.slug}
                    </code>{" "}
                    to confirm:
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={confirmSlug}
                  onChange={(e) => setConfirmSlug(e.target.value)}
                  placeholder={`Type "${s.slug}"`}
                  className="max-w-xs bg-white"
                />
                <Button
                  size="sm"
                  variant="destructive"
                  disabled={deleting || confirmSlug.trim().toLowerCase() !== s.slug.toLowerCase()}
                  onClick={handleConfirmDelete}
                >
                  {deleting ? "Deleting..." : "Confirm Permanent Delete"}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDeleteTarget(null);
                    setConfirmSlug("");
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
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
                          ? "border-red-600 bg-red-50 text-red-700"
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
