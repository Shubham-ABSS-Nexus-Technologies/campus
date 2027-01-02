"use client";

import React, { useMemo, useState } from "react";
import { Save, Trash2, AlertTriangle, Eye, EyeOff, ShieldAlert, Search } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Select, Badge } from "@/components/ui/primitives";
import { getAppDomain } from "@/lib/host";
import { type InstitutionTypeValue } from "@/lib/institution";
import {
  calculateSubscriptionAmount,
  getPlanPreset,
  normalizeTierKey,
  SAAS_MODULE_CATALOG,
} from "@/lib/plan-config";
import { showTopToast } from "@/lib/toast";
import { formatCurrencyINR } from "@/lib/utils";
import { BrandingUploadField } from "@/components/ui/BrandingUploadField";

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
  credentialDeliveryMode: "EMAIL" | "WHATSAPP" | "BOTH";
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
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "SUSPENDED">("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "SCHOOL" | "COLLEGE">("ALL");
  const [tierFilter, setTierFilter] = useState<"ALL" | "STARTER" | "GROWTH" | "ENTERPRISE">("ALL");
  const [savingId, setSavingId] = useState<string | null>(null);

  const filteredSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    return schools.filter((s) => {
      if (statusFilter === "ACTIVE" && !s.isActive) return false;
      if (statusFilter === "SUSPENDED" && s.isActive) return false;
      if (typeFilter !== "ALL" && s.institutionType !== typeFilter) return false;
      if (tierFilter !== "ALL" && normalizeTierKey(s.subscriptionPlan) !== tierFilter) return false;
      if (!q) return true;
      return `${s.name} ${s.slug}`.toLowerCase().includes(q);
    });
  }, [schools, search, statusFilter, typeFilter, tierFilter]);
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
    const flagSync: Partial<TenantRow> = {};
    if (mod === "HOSTEL") flagSync.hasHostel = !exists;
    if (mod === "TRANSPORT") flagSync.hasTransport = !exists;
    if (mod === "LIBRARY") flagSync.hasLibrary = !exists;
    if (mod === "ONLINE_EXAMS") flagSync.hasOnlineExam = !exists;
    if (mod === "PLACEMENTS") flagSync.hasPlacements = !exists;
    updateLocal(s.id, { enabledModules: next, ...flagSync });
  }

  function applyPlanPreset(s: TenantRow, nextPlan: string, nextType: InstitutionTypeValue) {
    const preset = getPlanPreset(nextPlan, nextType);
    updateLocal(s.id, {
      subscriptionPlan: preset.subscriptionPlan,
      studentCap: preset.studentCap,
      enabledModules: preset.enabledModules,
      institutionType: preset.institutionType,
      hasHostel: preset.hasHostel,
      hasTransport: preset.hasTransport,
      hasCourseRegistration: preset.hasCourseRegistration,
      hasPlacements: preset.hasPlacements,
      hasOnlineExam: preset.hasOnlineExam,
      hasClubs: preset.hasClubs,
      hasLibrary: preset.hasLibrary,
    });
  }

  async function saveSchool(s: TenantRow) {
    setSavingId(s.id);
    try {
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
          credentialDeliveryMode: s.credentialDeliveryMode,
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
        showTopToast("success", `Saved SaaS configuration for ${s.name}.`);
      } else {
        const data = await res.json().catch(() => ({}));
        showTopToast("error", data.error ?? `Failed to save settings for ${s.name}.`);
      }
    } catch {
      showTopToast("error", `Network error while saving settings for ${s.name}.`);
    } finally {
      setSavingId(null);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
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
        showTopToast("error", data.error ?? "Failed to delete school.");
        return;
      }
      setSchools((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showTopToast("success", `Permanently deleted "${deleteTarget.name}" (${deleteTarget.slug}) and all its data.`);
      setDeleteTarget(null);
      setConfirmSlug("");
      setAdminPassword("");
    } catch {
      showTopToast("error", "Network error while deleting school.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Search school name or subdomain slug..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "SUSPENDED")}
          className="w-36 text-xs"
        >
          <option value="ALL">All Status ({schools.length})</option>
          <option value="ACTIVE">Active Only</option>
          <option value="SUSPENDED">Suspended</option>
        </Select>
        <Select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as "ALL" | "SCHOOL" | "COLLEGE")}
          className="w-40 text-xs"
        >
          <option value="ALL">School &amp; College</option>
          <option value="SCHOOL">K-12 Schools</option>
          <option value="COLLEGE">Colleges / Univ</option>
        </Select>
        <Select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as "ALL" | "STARTER" | "GROWTH" | "ENTERPRISE")}
          className="w-40 text-xs"
        >
          <option value="ALL">All Tiers</option>
          <option value="STARTER">Starter / Core</option>
          <option value="GROWTH">Growth / Pro</option>
          <option value="ENTERPRISE">Enterprise / Univ</option>
        </Select>
      </div>

      {filteredSchools.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-sm text-slate-500">
            No schools/colleges matching your search or filter.
          </CardContent>
        </Card>
      ) : (
        filteredSchools.map((s) => {
        const tierKey = normalizeTierKey(s.subscriptionPlan);
        const est = calculateSubscriptionAmount({
          planCode: tierKey,
          institutionType: s.institutionType,
          activeStudents: s.studentCount,
          billingCycle: "ANNUAL",
        });
        return (
        <Card key={s.id}>
          <CardHeader className="flex-wrap">
            <div>
              <CardTitle className="flex flex-wrap items-center gap-2">
                <span>{s.name}</span>
                <Badge variant="outline">
                  {s.institutionType} · {est.spec.name} (₹{est.spec.annualPerStudent}/student/yr)
                </Badge>
              </CardTitle>
              <p className="text-xs text-slate-500 mt-0.5">
                {s.slug}.{displayDomain} · {s.studentCount} / {s.studentCap >= 100000 ? "Unlimited" : s.studentCap} students · Est. Annual:{" "}
                <strong className="text-emerald-700">{formatCurrencyINR(est.baseAmount)}/yr</strong> (+GST)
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
              <Button size="sm" onClick={() => saveSchool(s)} disabled={savingId === s.id}>
                <Save className="h-4 w-4" /> {savingId === s.id ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="text-xs font-semibold text-slate-600">
                  Subscription Tier (Auto-Sets Plan Modules)
                </label>
                <Select
                  value={tierKey}
                  onChange={(e) => applyPlanPreset(s, e.target.value, s.institutionType)}
                >
                  <option value="STARTER">
                    {s.institutionType === "COLLEGE" ? "College Core (₹250/yr)" : "School Starter (₹150/yr)"}
                  </option>
                  <option value="GROWTH">
                    {s.institutionType === "COLLEGE" ? "College Pro (₹360/yr)" : "School Growth (₹240/yr)"}
                  </option>
                  <option value="ENTERPRISE">
                    {s.institutionType === "COLLEGE" ? "University Multi-Campus (₹480/yr)" : "School Enterprise (₹340/yr)"}
                  </option>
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
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-600">
                  Enforced SaaS Modules ({s.enabledModules.length}/{SAAS_MODULE_CATALOG.length} active)
                </p>
                <button
                  type="button"
                  onClick={() => applyPlanPreset(s, tierKey, s.institutionType)}
                  className="text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  Reset to {est.spec.name} Defaults
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {SAAS_MODULE_CATALOG.map((mod) => {
                  const enabled = s.enabledModules.includes(mod.key);
                  return (
                    <button
                      key={mod.key}
                      type="button"
                      onClick={() => toggleModule(s, mod.key)}
                      title={mod.desc}
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 ${
                        enabled
                          ? "border-red-600 bg-red-50 text-red-700"
                          : "border-slate-200 bg-slate-50 text-slate-400"
                      }`}
                    >
                      <span>{mod.label}</span>
                      <span className="text-[9px] uppercase opacity-75">
                        {mod.tier === "CORE" ? "Core" : mod.tier === "GROWTH" ? "Growth" : "Ent"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-slate-100 pt-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-slate-600">
                  Student Credential Delivery Channel (Super Admin Only)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ["EMAIL", "1. Email Only"],
                      ["WHATSAPP", "2. WhatsApp Only"],
                      ["BOTH", "3. Email + WhatsApp"],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateLocal(s.id, { credentialDeliveryMode: mode })}
                      className={`rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                        s.credentialDeliveryMode === mode
                          ? "border-slate-900 bg-slate-900 text-white"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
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
                    onClick={() => applyPlanPreset(s, tierKey, "SCHOOL")}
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
                    onClick={() => applyPlanPreset(s, tierKey, "COLLEGE")}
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
        );
      })
      )}
    </div>
  );
}
