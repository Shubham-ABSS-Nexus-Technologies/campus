"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Save, SlidersHorizontal, Eye, Lock } from "lucide-react";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Badge } from "@/components/ui/primitives";
import { BrandingUploadField } from "@/components/ui/BrandingUploadField";
import { getDefaultModulesForType, type InstitutionTypeValue } from "@/lib/institution";
import { getPlanSpec, isModuleEnabledForTenant, type SaasModuleKey } from "@/lib/plan-config";

export function SchoolSettingsClient({
  initial,
}: {
  initial: {
    name: string;
    address: string;
    affiliationNo: string;
    logoUrl: string;
    loginBgUrl: string;
    primaryColor: string;
    principalSignature: string;
    whatsappEnabled: boolean;
    phone: string;
    email: string;
    subscriptionPlan: string;
    enabledModules: string[];
    institutionType: InstitutionTypeValue;
    hasHostel: boolean;
    hasTransport: boolean;
    hasCourseRegistration: boolean;
    hasPlacements: boolean;
    hasOnlineExam: boolean;
    hasClubs: boolean;
    hasLibrary: boolean;
    showDriverDetailsToParents: boolean;
    visitorLogRetentionDays: number;
  };
}) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);
  const activePlan = getPlanSpec(initial.subscriptionPlan, form.institutionType);

  function applyInstitutionPreset(type: InstitutionTypeValue) {
    const preset = getDefaultModulesForType(type);
    setForm((prev) => ({
      ...prev,
      ...preset,
      hasHostel: isModuleEnabledForTenant({ ...initial, institutionType: type }, "HOSTEL") && preset.hasHostel,
      hasTransport: isModuleEnabledForTenant({ ...initial, institutionType: type }, "TRANSPORT") && preset.hasTransport,
      hasPlacements: isModuleEnabledForTenant({ ...initial, institutionType: type }, "PLACEMENTS") && preset.hasPlacements,
      hasOnlineExam: isModuleEnabledForTenant({ ...initial, institutionType: type }, "ONLINE_EXAMS") && preset.hasOnlineExam,
      hasLibrary: isModuleEnabledForTenant({ ...initial, institutionType: type }, "LIBRARY") && preset.hasLibrary,
    }));
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    setErr("");
    try {
      const res = await fetch("/api/school/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setMsg("Institution branding & module settings saved across all portals.");
        router.refresh();
      } else {
        const data = await res.json().catch(() => ({}));
        setErr(data.error ?? "Failed to save settings");
      }
    } finally {
      setSaving(false);
    }
  }

  const moduleToggles: Array<{
    key: "hasHostel" | "hasTransport" | "hasCourseRegistration" | "hasPlacements" | "hasOnlineExam" | "hasClubs" | "hasLibrary";
    label: string;
    desc: string;
    planModule?: SaasModuleKey;
  }> = [
    { key: "hasHostel", label: "Hostel & Gate Pass", desc: "Enables room/mess info & QR outpass tab in Student Portal.", planModule: "HOSTEL" },
    { key: "hasTransport", label: "School Transport", desc: "Shows bus route & live tracking card on Student Home.", planModule: "TRANSPORT" },
    { key: "hasCourseRegistration", label: "Course Registration", desc: "Allows students to select electives & credits." },
    { key: "hasPlacements", label: "Placements & Internships", desc: "Enables campus placement drives & applications.", planModule: "PLACEMENTS" },
    { key: "hasOnlineExam", label: "Online Exams", desc: "Enables proctored online tests tab in Examinations.", planModule: "ONLINE_EXAMS" },
    { key: "hasClubs", label: "Clubs & Societies", desc: "Enables student clubs tab inside Calendar & Events." },
    { key: "hasLibrary", label: "Library Portal", desc: "Shows issued books, due dates, and catalog in Student Portal.", planModule: "LIBRARY" },
  ];

  return (
    <form onSubmit={save} className="space-y-6">
      <Card>
        <CardHeader><CardTitle>Institution Details &amp; Notifications</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="text-xs font-semibold text-slate-600">Institution Name</label>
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
              <BrandingUploadField
                label="School Logo (PNG/JPG/WEBP)"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                previewClassName="h-12 w-12 rounded-full object-contain"
              />
            </div>
            <div>
              <BrandingUploadField
                label="Login Background Photo (PNG/JPG/WEBP)"
                value={form.loginBgUrl}
                onChange={(url) => setForm({ ...form, loginBgUrl: url })}
                previewClassName="h-12 w-20 object-cover"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Primary Brand Color</label>
              <div className="flex items-center gap-2 mt-1">
                <input
                  type="color"
                  value={form.primaryColor || "#dc2626"}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="h-9 w-12 rounded border border-slate-200 bg-white p-0.5 cursor-pointer"
                />
                <Input
                  value={form.primaryColor || "#dc2626"}
                  onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                  className="font-mono text-xs"
                />
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600">Principal / Dean Signature Text</label>
              <Input value={form.principalSignature} onChange={(e) => setForm({ ...form, principalSignature: e.target.value })} />
            </div>
            <div className="sm:col-span-2 space-y-2.5">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.whatsappEnabled}
                  onChange={(e) => setForm({ ...form, whatsappEnabled: e.target.checked })}
                />
                Enable Meta WhatsApp Cloud API Alerts (Absent, Fee Receipts, Gate Pass &amp; Infirmary)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.showDriverDetailsToParents}
                  onChange={(e) =>
                    setForm({ ...form, showDriverDetailsToParents: e.target.checked })
                  }
                />
                Show Bus Driver Name &amp; Vehicle Number to Parents on Live GPS Tracking
              </label>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <label className="text-xs font-semibold text-slate-700">
                  Front-Desk Visitor Log Retention (Days, min 30):
                </label>
                <Input
                  type="number"
                  min={30}
                  max={365}
                  value={form.visitorLogRetentionDays}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      visitorLogRetentionDays: Math.max(30, Math.min(365, Number(e.target.value) || 90)),
                    })
                  }
                  className="w-28"
                />
              </div>
            </div>
            <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-red-600" /> Live Login &amp; Portal Branding Preview
              </p>
              <div
                className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 p-5 text-white"
                style={
                  form.loginBgUrl
                    ? {
                        backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.82), rgba(15,23,42,0.72)), url("${form.loginBgUrl}")`,
                        backgroundSize: "cover",
                        backgroundPosition: "center",
                      }
                    : undefined
                }
              >
                <div className="flex items-center gap-3.5">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1 shadow">
                    {form.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={form.logoUrl} alt={form.name} loading="lazy" decoding="async" className="h-full w-full rounded-full object-contain" />
                    ) : (
                      <span className="text-[10px] font-bold text-slate-400">LOGO</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-white">{form.name || "School Name"}</p>
                    <p className="truncate text-[11px] text-slate-300">
                      Portal Login Background &amp; Sidebar Brand Preview
                    </p>
                  </div>
                  <span
                    className="rounded-lg px-3 py-1.5 text-[11px] font-semibold text-white shadow-xs shrink-0"
                    style={{ backgroundColor: form.primaryColor || "#dc2626" }}
                  >
                    Sign In Theme
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-wrap">
          <CardTitle className="flex items-center gap-2">
            <SlidersHorizontal className="h-5 w-5 text-red-600" />
            Module &amp; Institution Settings
          </CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="default">{activePlan.name} Plan</Badge>
            <Badge variant="outline">
              Active Mode: {form.institutionType === "COLLEGE" ? "College / University" : "K-12 School"}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div>
            <p className="text-xs font-semibold text-slate-600 mb-2">
              Institution Type (1-Click Recommended Defaults)
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant={form.institutionType === "SCHOOL" ? "default" : "outline"}
                onClick={() => applyInstitutionPreset("SCHOOL")}
              >
                K-12 School Preset
              </Button>
              <Button
                type="button"
                size="sm"
                variant={form.institutionType === "COLLEGE" ? "default" : "outline"}
                onClick={() => applyInstitutionPreset("COLLEGE")}
              >
                College / University Preset
              </Button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {moduleToggles.map((item) => {
              const planUnlocked =
                !item.planModule ||
                isModuleEnabledForTenant(
                  {
                    subscriptionPlan: initial.subscriptionPlan,
                    enabledModules: initial.enabledModules,
                    institutionType: form.institutionType,
                  },
                  item.planModule
                );

              return (
                <label
                  key={item.key}
                  className={`flex items-start gap-3 rounded-lg border p-3 transition-colors ${
                    planUnlocked
                      ? "border-slate-200 cursor-pointer hover:bg-slate-50"
                      : "border-amber-200 bg-amber-50/40 cursor-not-allowed opacity-85"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mt-1"
                    disabled={!planUnlocked}
                    checked={planUnlocked ? form[item.key] : false}
                    onChange={(e) => setForm({ ...form, [item.key]: e.target.checked })}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-xs font-semibold text-slate-900">{item.label}</p>
                      {!planUnlocked && (
                        <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          <Lock className="h-2.5 w-2.5" /> Plan Locked
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                    {!planUnlocked && (
                      <Link
                        href="/admin/billing"
                        className="mt-1 inline-block text-[11px] font-semibold text-red-700 hover:underline"
                      >
                        Upgrade in Billing &amp; Plan →
                      </Link>
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-2">
            {msg && <span className="text-xs font-medium text-emerald-700">{msg}</span>}
            {err && <span className="text-xs font-medium text-red-600">{err}</span>}
            <Button type="submit" disabled={saving} className="ml-auto">
              <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Settings"}
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
