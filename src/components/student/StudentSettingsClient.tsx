"use client";

import React, { useState } from "react";
import { Lock, Bell, Save, CheckCircle2, AlertCircle } from "lucide-react";
import { StudentTabs } from "./StudentTabs";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";

export interface StudentNotificationPrefs {
  examAlerts: boolean;
  feeReminders: boolean;
  attendanceUpdates: boolean;
  libraryDueAlerts: boolean;
  campusNotices: boolean;
}

export function StudentSettingsClient({
  hasPassword,
  initialPrefs,
  apiEndpoint = "/api/student/settings",
}: {
  hasPassword: boolean;
  initialPrefs: StudentNotificationPrefs;
  apiEndpoint?: string;
}) {
  const [activeTab, setActiveTab] = useState("security");
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [prefs, setPrefs] = useState<StudentNotificationPrefs>(initialPrefs);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const tabs = [
    { id: "security", label: "Security & Password" },
    { id: "notifications", label: "Notification Preferences" },
  ];

  async function handlePasswordSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSaving(true);
    try {
      const res = await fetch(apiEndpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "password",
          currentPassword,
          newPassword,
          confirmPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "Could not update password.");
        return;
      }
      setMsg(data.message ?? "Password updated.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch {
      setErr("Network error while updating password.");
    } finally {
      setSaving(false);
    }
  }

  async function handlePrefsSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setErr("");
    setSaving(true);
    try {
      const res = await fetch(apiEndpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "notifications",
          notificationPrefs: prefs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error ?? "Could not save preferences.");
        return;
      }
      setMsg(data.message ?? "Preferences saved.");
    } catch {
      setErr("Network error while saving preferences.");
    } finally {
      setSaving(false);
    }
  }

  const prefItems: Array<{
    key: keyof StudentNotificationPrefs;
    label: string;
    desc: string;
  }> = [
    { key: "examAlerts", label: "Exam Datesheets & Result Alerts", desc: "Notify when exam schedules or marksheets are published." },
    { key: "feeReminders", label: "Fee Due & Receipt Reminders", desc: "Receive reminders before due dates and payment receipts." },
    { key: "attendanceUpdates", label: "Attendance Shortage / Leave Updates", desc: "Alerts for low attendance (<75%) and leave approvals." },
    { key: "libraryDueAlerts", label: "Library Book Due Reminders", desc: "Reminders before issued library books reach due date." },
    { key: "campusNotices", label: "Campus Announcements & Notices", desc: "General circulars, holidays, and event updates." },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Account Settings</h1>
        <p className="text-sm text-slate-500">
          Manage your account password and notification preferences.
        </p>
      </div>

      <StudentTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4" />
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-medium text-red-700 flex items-center gap-2">
          <AlertCircle className="h-4 w-4" />
          {err}
        </div>
      )}

      {activeTab === "security" && (
        <Card className="max-w-lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-red-600" />
              {hasPassword ? "Change Password" : "Set Account Password"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              {hasPassword && (
                <div>
                  <label className="text-xs font-semibold text-slate-600">Current Password</label>
                  <Input
                    type="password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                  />
                </div>
              )}
              <div>
                <label className="text-xs font-semibold text-slate-600">New Password</label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600">Confirm New Password</label>
                <Input
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={saving} className="w-full">
                <Save className="h-4 w-4" /> {saving ? "Saving..." : hasPassword ? "Update Password" : "Set Password"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {activeTab === "notifications" && (
        <Card className="max-w-2xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-red-600" />
              Notification Preferences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePrefsSubmit} className="space-y-3">
              {prefItems.map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-4 rounded-lg border border-slate-200 p-3.5 cursor-pointer hover:bg-slate-50"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-red-600"
                    checked={prefs[item.key]}
                    onChange={(e) =>
                      setPrefs((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                  />
                </label>
              ))}
              <Button type="submit" disabled={saving}>
                <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Preferences"}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
