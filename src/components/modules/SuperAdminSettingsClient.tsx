"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, KeyRound, UserPlus, Eye, EyeOff, CheckCircle2, Image as ImageIcon, Save } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { BrandingUploadField } from "@/components/ui/BrandingUploadField";

export interface SuperAdminRecord {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PlatformBrandingInput {
  platformName: string;
  logoUrl: string;
  loginBgUrl: string;
  primaryColor: string;
}

export function SuperAdminSettingsClient({
  initialAdmins,
  currentUserId,
  initialBranding,
}: {
  initialAdmins: SuperAdminRecord[];
  currentUserId: string;
  initialBranding: PlatformBrandingInput;
}) {
  const router = useRouter();
  const [admins, setAdmins] = useState<SuperAdminRecord[]>(initialAdmins);
  const currentAdmin = admins.find((a) => a.id === currentUserId);

  // Platform Branding state
  const [branding, setBranding] = useState<PlatformBrandingInput>(initialBranding);
  const [savingBrand, setSavingBrand] = useState(false);
  const [brandMessage, setBrandMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Self-update form
  const [name, setName] = useState(currentAdmin?.name ?? "");
  const [email, setEmail] = useState(currentAdmin?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [savingSelf, setSavingSelf] = useState(false);
  const [selfMessage, setSelfMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Add new Super Admin form
  const [newAdminName, setNewAdminName] = useState("");
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [newAdminPassword, setNewAdminPassword] = useState("");
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [createMessage, setCreateMessage] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  async function handleUpdateSelf(e: React.FormEvent) {
    e.preventDefault();
    setSelfMessage(null);

    if (newPassword && newPassword !== confirmPassword) {
      setSelfMessage({ type: "err", text: "New password and confirm password do not match." });
      return;
    }

    setSavingSelf(true);
    try {
      const res = await fetch("/api/super-admin/account", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          email,
          currentPassword,
          newPassword: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setSelfMessage({ type: "err", text: data.error ?? "Failed to update account." });
        return;
      }

      setAdmins((prev) =>
        prev.map((a) =>
          a.id === currentUserId
            ? { ...a, name: data.admin.name, email: data.admin.email }
            : a
        )
      );
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setSelfMessage({
        type: "ok",
        text: "Your Super Admin credentials have been updated! Use your new email/password next time you sign in.",
      });
    } catch {
      setSelfMessage({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSavingSelf(false);
    }
  }

  async function handleCreateAdmin(e: React.FormEvent) {
    e.preventDefault();
    setCreateMessage(null);
    setCreatingAdmin(true);
    try {
      const res = await fetch("/api/super-admin/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newAdminName,
          email: newAdminEmail,
          password: newAdminPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCreateMessage({ type: "err", text: data.error ?? "Could not create Super Admin." });
        return;
      }

      setAdmins((prev) => [...prev, data.admin]);
      setNewAdminName("");
      setNewAdminEmail("");
      setNewAdminPassword("");
      setCreateMessage({
        type: "ok",
        text: `Super Admin "${data.admin.email}" created! They can now sign in with password or Google (if Gmail).`,
      });
    } catch {
      setCreateMessage({ type: "err", text: "Network error. Please try again." });
    } finally {
      setCreatingAdmin(false);
    }
  }

  async function handleToggleActive(userId: string) {
    const res = await fetch("/api/super-admin/account", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_ACTIVE", userId }),
    });
    if (res.ok) {
      const data = await res.json();
      setAdmins((prev) =>
        prev.map((a) => (a.id === userId ? { ...a, isActive: data.admin.isActive } : a))
      );
    }
  }

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    setBrandMessage(null);
    setSavingBrand(true);
    try {
      const res = await fetch("/api/super-admin/branding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(branding),
      });
      const data = await res.json();
      if (!res.ok) {
        setBrandMessage({ type: "err", text: data.error ?? "Failed to save platform branding." });
        return;
      }
      setBrandMessage({
        type: "ok",
        text: "Platform Admin Logo & Login Background saved across admin.campuscore.website!",
      });
      router.refresh();
    } catch {
      setBrandMessage({ type: "err", text: "Network error. Please try again." });
    } finally {
      setSavingBrand(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Account, Branding &amp; Security</h1>
        <p className="text-sm text-slate-500">
          Customize Super Admin Logo &amp; Login Background Photo, or manage Platform Control credentials.
        </p>
      </div>

      {/* Platform Admin Branding Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="h-4 w-4 text-red-600" />
            Platform Admin Logo &amp; Login Background Photo (admin.campuscore.website)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveBranding} className="space-y-4">
            {brandMessage && (
              <div
                className={`rounded-lg border p-3 text-xs font-medium ${
                  brandMessage.type === "ok"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-red-200 bg-red-50 text-red-700"
                }`}
              >
                {brandMessage.type === "ok" && (
                  <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5" />
                )}
                {brandMessage.text}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="text-xs font-semibold text-slate-700">Platform Control Title</label>
                <Input
                  required
                  value={branding.platformName}
                  onChange={(e) => setBranding({ ...branding, platformName: e.target.value })}
                  placeholder="CampusCore Platform Control"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-700">Primary Brand Color</label>
                <div className="flex items-center gap-2 mt-1">
                  <input
                    type="color"
                    value={branding.primaryColor || "#dc2626"}
                    onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                    className="h-9 w-12 rounded border border-slate-200 bg-white p-0.5 cursor-pointer"
                  />
                  <Input
                    value={branding.primaryColor || "#dc2626"}
                    onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                    className="font-mono text-xs"
                  />
                </div>
              </div>
              <BrandingUploadField
                label="Platform Admin Logo (PNG/JPG/WEBP)"
                value={branding.logoUrl}
                onChange={(url) => setBranding({ ...branding, logoUrl: url })}
                previewClassName="h-12 w-12 rounded-full object-contain"
              />
              <BrandingUploadField
                label="Platform Admin Login Background Photo (PNG/JPG/WEBP)"
                value={branding.loginBgUrl}
                onChange={(url) => setBranding({ ...branding, loginBgUrl: url })}
                previewClassName="h-12 w-20 object-cover"
              />
            </div>

            <div
              className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-white"
              style={
                branding.loginBgUrl
                  ? {
                      backgroundImage: `linear-gradient(135deg, rgba(15,23,42,0.82), rgba(15,23,42,0.72)), url("${branding.loginBgUrl}")`,
                      backgroundSize: "cover",
                      backgroundPosition: "center",
                    }
                  : undefined
              }
            >
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-white p-1">
                  {branding.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={branding.logoUrl} alt="Platform Logo" loading="lazy" decoding="async" className="h-full w-full rounded-full object-contain" />
                  ) : (
                    <ShieldCheck className="h-6 w-6 text-rose-700" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{branding.platformName || "CampusCore Platform Control"}</p>
                  <p className="truncate text-[11px] text-slate-300">Live Platform Login &amp; Sidebar Preview</p>
                </div>
                <span
                  className="rounded-lg px-3 py-1 text-[11px] font-semibold text-white shrink-0"
                  style={{ backgroundColor: branding.primaryColor || "#dc2626" }}
                >
                  Admin Sign In
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" disabled={savingBrand}>
                <Save className="h-4 w-4" /> {savingBrand ? "Saving..." : "Save Platform Branding"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Card 1: Update My Profile & Password */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-red-600" />
              Update My Super Admin Login
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleUpdateSelf} className="space-y-4">
              {selfMessage && (
                <div
                  className={`rounded-lg border p-3 text-xs font-medium ${
                    selfMessage.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {selfMessage.type === "ok" && (
                    <CheckCircle2 className="mr-1.5 inline h-3.5 w-3.5" />
                  )}
                  {selfMessage.text}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700">Full Name</label>
                <Input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your Name"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">
                  Login Email / Gmail ID
                </label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@gmail.com"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700">
                    Current Password (Required)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    {showPasswords ? "Hide" : "Show"}
                  </button>
                </div>
                <Input
                  type={showPasswords ? "text" : "password"}
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter current password"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    New Password (Optional)
                  </label>
                  <Input
                    type={showPasswords ? "text" : "password"}
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Min 8 chars"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-700">
                    Confirm New Password
                  </label>
                  <Input
                    type={showPasswords ? "text" : "password"}
                    minLength={8}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repeat new password"
                  />
                </div>
              </div>

              <Button type="submit" disabled={savingSelf} className="w-full">
                {savingSelf ? "Saving Changes..." : "Save Credentials"}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Card 2: Add New Super Admin */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-red-600" />
              Add Real Super Admin / Gmail User
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-xs text-slate-500">
              Create a new Platform Super Admin (e.g. your personal Gmail ID for 1-click Google Sign-In) and optionally deactivate the default demo account below.
            </p>
            <form onSubmit={handleCreateAdmin} className="space-y-3">
              {createMessage && (
                <div
                  className={`rounded-lg border p-3 text-xs font-medium ${
                    createMessage.type === "ok"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {createMessage.text}
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-slate-700">Admin Name</label>
                <Input
                  required
                  value={newAdminName}
                  onChange={(e) => setNewAdminName(e.target.value)}
                  placeholder="e.g. Shubham Kumar"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Email / Gmail ID</label>
                <Input
                  type="email"
                  required
                  value={newAdminEmail}
                  onChange={(e) => setNewAdminEmail(e.target.value)}
                  placeholder="e.g. yourname@gmail.com"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-700">Password (Min 8 chars)</label>
                <Input
                  type={showPasswords ? "text" : "password"}
                  required
                  minLength={8}
                  value={newAdminPassword}
                  onChange={(e) => setNewAdminPassword(e.target.value)}
                  placeholder="Strong password"
                />
              </div>

              <Button type="submit" disabled={creatingAdmin} className="w-full">
                {creatingAdmin ? "Creating..." : "Create Super Admin"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Super Admins List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-red-600" />
            Registered Platform Super Admins ({admins.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y divide-slate-100">
            {admins.map((a) => (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
              >
                <div>
                  <div className="font-semibold text-slate-900">
                    {a.name}{" "}
                    {a.id === currentUserId && (
                      <Badge variant="outline" className="ml-1.5">You</Badge>
                    )}
                  </div>
                  <div className="text-xs text-slate-500">{a.email}</div>
                </div>
                <div className="flex items-center gap-3">
                  <Badge variant={a.isActive ? "success" : "danger"}>
                    {a.isActive ? "ACTIVE" : "DISABLED"}
                  </Badge>
                  {a.id !== currentUserId && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleActive(a.id)}
                    >
                      {a.isActive ? "Disable" : "Activate"}
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
