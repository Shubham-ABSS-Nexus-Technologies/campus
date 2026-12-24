"use client";

import React, { useState } from "react";
import { Save, Trash2, AlertTriangle, Eye, EyeOff, ShieldAlert } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { getAppDomain } from "@/lib/host";
import { getDefaultModulesForType, type InstitutionTypeValue } from "@/lib/institution";
import { BrandingUploadField } from "@/components/ui/BrandingUploadField";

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
  institutionType: InstitutionTypeValue;
  hasHostel: boolean;
  hasTransport: boolean;
  hasCourseRegistration: boolean;
  hasPlacements: boolean;
  hasOnlineExam: boolean;
  hasClubs: boolean;
  hasLibrary: boolean;
  logoUrl: string;
  loginBgUrl: string;
  primaryColor: string;
}

export function SuperAdminControlsClient({ initialSchools }: { initialSchools: TenantRow[] }) {
  const [schools, setSchools] = useState(initialSchools);
  const [msg, setMsg] = useState("");
  const [errMsg, setErrMsg] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<TenantRow | null>(null);
  const [confirmSlug, setConfirmSlug] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showDeletePassword, setShowDeletePassword] = useState(false);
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
        institutionType: s.institutionType,
        hasHostel: s.hasHostel,
        hasTransport: s.hasTransport,
        hasCourseRegistration: s.hasCourseRegistration,
        hasPlacements: s.hasPlacements,
        hasOnlineExam: s.hasOnlineExam,
        hasClubs: s.hasClubs,
        hasLibrary: s.hasLibrary,
        logoUrl: s.logoUrl,
        loginBgUrl: s.loginBgUrl,
        primaryColor: s.primaryColor,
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
          adminPassword,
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
      setAdminPassword("");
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

            <div className="border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-slate-600">
                  Institution Type &amp; Student Portal Modules
                </p>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateLocal(s.id, getDefaultModulesForType("SCHOOL"))}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      s.institutionType === "SCHOOL"
                        ? "border-red-600 bg-red-600 text-white"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    School
                  </button>
                  <button
                    type="button"
                    onClick={() => updateLocal(s.id, getDefaultModulesForType("COLLEGE"))}
                    className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                      s.institutionType === "COLLEGE"
                        ? "border-red-600 bg-red-600 text-white"
                        : "border-slate-200 bg-white text-slate-600"
                    }`}
                  >
                    College
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    ["hasHostel", "Hostel & Gate Pass"],
                    ["hasTransport", "Transport"],
                    ["hasCourseRegistration", "Course Reg"],
                    ["hasPlacements", "Placements"],
                    ["hasOnlineExam", "Online Exam"],
                    ["hasClubs", "Clubs"],
                    ["hasLibrary", "Library"],
                  ] as const
                ).map(([flag, label]) => (
                  <label
                    key={flag}
                    className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1 text-xs text-slate-700 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={s[flag]}
                      onChange={(e) => updateLocal(s.id, { [flag]: e.target.checked })}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3 grid gap-3 sm:grid-cols-3">
              <BrandingUploadField
                label="School Logo"
                value={s.logoUrl}
                onChange={(url) => updateLocal(s.id, { logoUrl: url })}
                previewClassName="h-10 w-10 rounded-full object-contain"
              />
              <BrandingUploadField
                label="Login Background Photo"
                value={s.loginBgUrl}
                onChange={(url) => updateLocal(s.id, { loginBgUrl: url })}
                previewClassName="h-10 w-16 object-cover"
              />
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-slate-600">Primary Brand Color</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={s.primaryColor || "#dc2626"}
                    onChange={(e) => updateLocal(s.id, { primaryColor: e.target.value })}
                    className="h-9 w-12 rounded border border-slate-200 bg-white p-0.5 cursor-pointer"
                  />
                  <Input
                    value={s.primaryColor || "#dc2626"}
                    onChange={(e) => updateLocal(s.id, { primaryColor: e.target.value })}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
            </div>

            {/* Danger Zone */}
            <div className="border-t border-red-100 pt-3">
              {deleteTarget?.id !== s.id ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <ShieldAlert className="h-4 w-4 text-red-500" />
                    <span>
                      <strong className="text-slate-700">Danger Zone:</strong> Permanently delete this school and all its data.
                    </span>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-red-200 text-red-700 hover:bg-red-50"
                    onClick={() => {
                      setDeleteTarget(s);
                      setConfirmSlug("");
                      setAdminPassword("");
                      setErrMsg("");
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Delete School...
                  </Button>
                </div>
              ) : (
                <div className="rounded-lg border border-red-200 bg-red-50 p-4 space-y-3">
                  <div className="flex items-start gap-2 text-xs text-red-800">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                    <div>
                      <p className="font-bold">Security Verification Required</p>
                      <p>
                        This will permanently erase <strong>{s.name}</strong> and ALL its users,
                        students, staff, fees, exams, LMS courses, and logs. Enter the school slug{" "}
                        <code className="rounded bg-red-100 px-1 py-0.5 font-mono font-semibold">
                          {s.slug}
                        </code>{" "}
                        and your <strong>Super Admin password</strong> to confirm:
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 max-w-xl">
                    <Input
                      value={confirmSlug}
                      onChange={(e) => setConfirmSlug(e.target.value)}
                      placeholder={`Type school slug "${s.slug}"`}
                      className="bg-white"
                    />
                    <div className="relative">
                      <Input
                        type={showDeletePassword ? "text" : "password"}
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        placeholder="Your Super Admin password"
                        className="bg-white pr-9"
                      />
                      <button
                        type="button"
                        onClick={() => setShowDeletePassword((v) => !v)}
                        className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                        aria-label={showDeletePassword ? "Hide password" : "Show password"}
                      >
                        {showDeletePassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={
                        deleting ||
                        confirmSlug.trim().toLowerCase() !== s.slug.toLowerCase() ||
                        adminPassword.length < 6
                      }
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
                        setAdminPassword("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
