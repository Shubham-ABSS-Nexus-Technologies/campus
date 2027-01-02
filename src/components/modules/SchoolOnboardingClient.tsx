"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Plus,
  Globe,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  ExternalLink,
  Wand2,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Select,
  Badge,
} from "@/components/ui/primitives";
import { getAppDomain } from "@/lib/host";
import { getPlanSpec } from "@/lib/plan-config";
import { BrandingUploadField } from "@/components/ui/BrandingUploadField";
import { showTopToast } from "@/lib/toast";

interface SchoolRow {
  id: string;
  name: string;
  slug: string;
  board: string;
  email: string;
  city: string | null;
  isActive: boolean;
  subscriptionPlan: string;
  credentialDeliveryMode?: "EMAIL" | "WHATSAPP" | "BOTH";
  enabledModules: string[];
  logoUrl?: string | null;
  loginBgUrl?: string | null;
  primaryColor?: string;
  _count: { students: number; users: number };
}

interface ProvisionedCredentials {
  schoolName: string;
  portalUrl: string;
  adminEmail: string;
  revealId?: string;
  adminPassword?: string;
}

function generateStrongPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
  const bytes = new Uint8Array(12);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  }
  return Array.from(bytes, (b) => chars[b % chars.length]).join("");
}

export function SchoolOnboardingClient({ initialSchools }: { initialSchools: SchoolRow[] }) {
  const [schools, setSchools] = useState(initialSchools);
  const [showForm, setShowForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [credentials, setCredentials] = useState<ProvisionedCredentials | null>(null);
  const [revealPassword, setRevealPassword] = useState("");
  const [revealing, setRevealing] = useState(false);
  const [revealError, setRevealError] = useState("");
  const [copied, setCopied] = useState(false);

  const [form, setForm] = useState({
    name: "",
    slug: "",
    board: "CBSE",
    institutionType: "SCHOOL" as "SCHOOL" | "COLLEGE",
    subscriptionPlan: "GROWTH" as "STARTER" | "GROWTH" | "ENTERPRISE",
    credentialDeliveryMode: "EMAIL" as "EMAIL" | "WHATSAPP" | "BOTH",
    email: "",
    phone: "",
    city: "",
    adminName: "",
    adminEmail: "",
    adminPassword: "",
    logoUrl: "",
    loginBgUrl: "",
    primaryColor: "#dc2626",
  });

  const domain = getAppDomain();
  const displayDomain = domain === "localhost" ? "campuscore.website" : domain;

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/schools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(
          typeof data.error === "string"
            ? data.error
            : "Failed to onboard school. Please check all fields."
        );
        return;
      }

      if (data.credentials) {
        setCredentials({
          ...data.credentials,
          ...(form.adminPassword.trim() ? { adminPassword: form.adminPassword.trim() } : {}),
        });
        setRevealPassword("");
        setRevealError("");
        setCopied(false);
      }

      const refreshed = await fetch("/api/schools").then((r) => r.json());
      setSchools(refreshed.schools ?? []);
      setShowForm(false);
      showTopToast(
        "success",
        data.emailSent
          ? `Onboarded ${data.credentials?.schoolName ?? form.name}! Welcome email sent from support.`
          : `Onboarded ${data.credentials?.schoolName ?? form.name}! Share credentials manually (email skipped/failed).`
      );
      setForm({
        name: "",
        slug: "",
        board: "CBSE",
        institutionType: "SCHOOL",
        subscriptionPlan: "GROWTH",
        credentialDeliveryMode: "EMAIL",
        email: "",
        phone: "",
        city: "",
        adminName: "",
        adminEmail: "",
        adminPassword: "",
        logoUrl: "",
        loginBgUrl: "",
        primaryColor: "#dc2626",
      });
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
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

  async function handleCopyCredentials() {
    if (!credentials) return;
    const text = [
      `Welcome to CampusCore — ${credentials.schoolName}`,
      `Portal URL: ${credentials.portalUrl}`,
      `Principal Login Email: ${credentials.adminEmail}`,
      ...(credentials.adminPassword
        ? [`Temporary Password: ${credentials.adminPassword}`]
        : [`(Use the temporary password sent via email or set during onboarding.)`]),
      `(Please sign in and change your password after first login.)`,
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  }

  async function handleRevealSchoolCredentials(e: React.FormEvent) {
    e.preventDefault();
    if (!credentials?.revealId || !revealPassword) return;
    setRevealError("");
    setRevealing(true);
    try {
      const res = await fetch("/api/schools/credentials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          revealId: credentials.revealId,
          password: revealPassword,
        }),
      });
      const data = await res.json().catch(() => ({}));
      setRevealPassword("");
      if (!res.ok) {
        setRevealError(data.error ?? "Failed to reveal password.");
        return;
      }
      if (data.credentials?.adminPassword) {
        setCredentials((prev) =>
          prev
            ? { ...prev, revealId: undefined, adminPassword: data.credentials.adminPassword }
            : prev
        );
      }
    } catch {
      setRevealPassword("");
      setRevealError("Network error while loading credentials.");
    } finally {
      setRevealing(false);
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
        {credentials && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-emerald-900 font-semibold text-sm">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                School Provisioned! Ready-to-Share Principal Credentials
              </div>
              <button
                type="button"
                onClick={() => setCredentials(null)}
                className="text-xs text-emerald-700 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>

            <div className="grid gap-2 sm:grid-cols-3 rounded-lg bg-white border border-emerald-200 p-3 text-xs">
              <div>
                <p className="text-slate-400 font-medium">Portal URL</p>
                <p className="font-mono font-semibold text-slate-900 break-all">
                  {credentials.portalUrl}
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Principal Login Email</p>
                <p className="font-mono font-semibold text-slate-900 break-all">
                  {credentials.adminEmail}
                </p>
              </div>
              <div>
                <p className="text-slate-400 font-medium">Initial Password</p>
                {credentials.adminPassword ? (
                  <p className="font-mono font-semibold text-slate-900">
                    {credentials.adminPassword}
                  </p>
                ) : credentials.revealId ? (
                  <p className="text-amber-700 font-medium">
                    Hidden — reveal once below
                  </p>
                ) : (
                  <p className="text-slate-600">Sent via email / custom password set</p>
                )}
              </div>
            </div>

            {credentials.revealId && !credentials.adminPassword && (
              <form
                onSubmit={handleRevealSchoolCredentials}
                className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs"
              >
                <input
                  type="password"
                  required
                  placeholder="Enter your Super Admin password to reveal once"
                  value={revealPassword}
                  onChange={(e) => setRevealPassword(e.target.value)}
                  className="h-9 flex-1 min-w-[220px] rounded-md border border-amber-300 bg-white px-3 text-slate-900"
                />
                <Button type="submit" size="sm" disabled={revealing || !revealPassword}>
                  {revealing ? "Revealing..." : "Reveal Password Once"}
                </Button>
                {revealError && <p className="w-full text-red-700 font-medium">{revealError}</p>}
              </form>
            )}

            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={handleCopyCredentials}>
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Copied for WhatsApp / Email!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" /> Copy Credentials Message
                  </>
                )}
              </Button>
              <a
                href={credentials.portalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                Open School Portal <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        )}

        {showForm && (
          <form
            onSubmit={handleCreate}
            className="grid gap-3 rounded-xl border border-red-200 bg-red-50/40 p-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {error && (
              <div className="sm:col-span-2 lg:col-span-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}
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
              onChange={(e) =>
                setForm({
                  ...form,
                  slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""),
                })
              }
            />
            <Select value={form.board} onChange={(e) => setForm({ ...form, board: e.target.value })}>
              <option value="CBSE">CBSE</option>
              <option value="ICSE">ICSE</option>
              <option value="STATE_BOARD">State Board</option>
              <option value="IB">IB</option>
            </Select>
            <Select
              value={form.institutionType}
              onChange={(e) =>
                setForm({ ...form, institutionType: e.target.value as "SCHOOL" | "COLLEGE" })
              }
            >
              <option value="SCHOOL">K-12 School</option>
              <option value="COLLEGE">College / Higher-Ed</option>
            </Select>
            <Select
              value={form.subscriptionPlan}
              onChange={(e) =>
                setForm({
                  ...form,
                  subscriptionPlan: e.target.value as "STARTER" | "GROWTH" | "ENTERPRISE",
                })
              }
            >
              <option value="STARTER">
                {getPlanSpec("STARTER", form.institutionType).name} (₹
                {getPlanSpec("STARTER", form.institutionType).annualPerStudent}/yr)
              </option>
              <option value="GROWTH">
                {getPlanSpec("GROWTH", form.institutionType).name} (₹
                {getPlanSpec("GROWTH", form.institutionType).annualPerStudent}/yr)
              </option>
              <option value="ENTERPRISE">
                {getPlanSpec("ENTERPRISE", form.institutionType).name} (₹
                {getPlanSpec("ENTERPRISE", form.institutionType).annualPerStudent}/yr)
              </option>
            </Select>
            <Select
              value={form.credentialDeliveryMode}
              onChange={(e) =>
                setForm({
                  ...form,
                  credentialDeliveryMode: e.target.value as "EMAIL" | "WHATSAPP" | "BOTH",
                })
              }
            >
              <option value="EMAIL">Credentials: 1. Email Only</option>
              <option value="WHATSAPP">Credentials: 2. WhatsApp Only</option>
              <option value="BOTH">Credentials: 3. Email + WhatsApp</option>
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
              placeholder="Principal Login Email (or Gmail)"
              required
              value={form.adminEmail}
              onChange={(e) => setForm({ ...form, adminEmail: e.target.value })}
            />
            <div className="sm:col-span-2 flex gap-2">
              <div className="relative flex-1">
                <Input
                  type={showPass ? "text" : "password"}
                  placeholder="Initial Password (leave blank to auto-generate)"
                  value={form.adminPassword}
                  onChange={(e) => setForm({ ...form, adminPassword: e.target.value })}
                  className="pr-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((v) => !v)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  aria-label={showPass ? "Hide password" : "Show password"}
                >
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setForm({ ...form, adminPassword: generateStrongPassword() });
                  setShowPass(true);
                }}
              >
                <Wand2 className="h-4 w-4" /> Generate
              </Button>
            </div>
            <div className="sm:col-span-2">
              <BrandingUploadField
                label="School Logo (PNG/JPG/WEBP)"
                value={form.logoUrl}
                onChange={(url) => setForm({ ...form, logoUrl: url })}
                previewClassName="h-10 w-10 rounded-full object-contain"
              />
            </div>
            <div className="sm:col-span-2">
              <BrandingUploadField
                label="Login Background Photo (PNG/JPG/WEBP)"
                value={form.loginBgUrl}
                onChange={(url) => setForm({ ...form, loginBgUrl: url })}
                previewClassName="h-10 w-16 object-cover"
              />
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-semibold text-slate-600 shrink-0">Brand Color</label>
              <input
                type="color"
                value={form.primaryColor}
                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                className="h-9 w-12 rounded border border-slate-200 bg-white p-0.5 cursor-pointer"
              />
              <Input
                value={form.primaryColor}
                onChange={(e) => setForm({ ...form, primaryColor: e.target.value })}
                className="font-mono text-xs"
              />
            </div>
            <div className="sm:col-span-2 flex justify-end gap-2">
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
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-0.5">
                        {s.logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={s.logoUrl} alt={s.name} loading="lazy" decoding="async" className="h-full w-full rounded-full object-contain" />
                        ) : (
                          <span className="text-[10px] font-bold text-slate-400">
                            {s.name.slice(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span>{s.name}</span>
                          {s.loginBgUrl && (
                            <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                              Login BG
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500">{s.city ?? s.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="inline-flex items-center gap-1 text-xs font-mono text-red-700 bg-red-50 px-2 py-1 rounded">
                      <Globe className="h-3 w-3" />
                      {s.slug}.{displayDomain}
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
                    <div className="inline-flex items-center gap-2">
                      <Link
                        href="/super-admin/schools"
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Branding
                      </Link>
                      <Button variant="outline" size="sm" onClick={() => toggleActive(s)}>
                        {s.isActive ? "Suspend" : "Activate"}
                      </Button>
                    </div>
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
