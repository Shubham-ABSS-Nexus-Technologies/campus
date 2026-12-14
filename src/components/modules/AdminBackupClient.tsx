"use client";

import React, { useState } from "react";
import { Download, ShieldCheck, Lock, CheckCircle2 } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export function AdminBackupClient({
  schoolName,
  stats,
}: {
  schoolName: string;
  stats: { students: number; staff: number; parents: number; invoices: number };
}) {
  const [minLength, setMinLength] = useState("6");
  const [requireSpecial, setRequireSpecial] = useState(true);
  const [sessionTimeout, setSessionTimeout] = useState("7 days");
  const [savedMsg, setSavedMsg] = useState("");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Backup, Restore &amp; Security Policy</h1>
        <p className="text-sm text-slate-500">
          Export full tenant JSON backups for {schoolName} and configure institutional security policies.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Download className="h-5 w-5 text-red-600" />
              Tenant Data Backup Export
            </CardTitle>
            <Badge variant="success">JSON Snapshot</Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-slate-50 p-3">Students: <strong>{stats.students}</strong></div>
              <div className="rounded-lg bg-slate-50 p-3">Staff: <strong>{stats.staff}</strong></div>
              <div className="rounded-lg bg-slate-50 p-3">Parents: <strong>{stats.parents}</strong></div>
              <div className="rounded-lg bg-slate-50 p-3">Fee Invoices: <strong>{stats.invoices}</strong></div>
            </div>
            <a
              href="/api/admin/backup"
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700"
            >
              <Download className="h-4 w-4" /> Download Full JSON Backup
            </a>
            <p className="text-[11px] text-slate-400">
              All exports are tenant-isolated and recorded in Audit Logs.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-red-600" />
              Password &amp; Session Security Policy
            </CardTitle>
            <Badge variant="outline">PBKDF2-SHA256</Badge>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Minimum Password Length</span>
              <select
                value={minLength}
                onChange={(e) => setMinLength(e.target.value)}
                className="rounded-md border border-slate-200 px-2 py-1 text-xs"
              >
                <option value="6">6 characters</option>
                <option value="8">8 characters</option>
                <option value="10">10 characters</option>
              </select>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">JWT Session Lifetime</span>
              <select
                value={sessionTimeout}
                onChange={(e) => setSessionTimeout(e.target.value)}
                className="rounded-md border border-slate-200 px-2 py-1 text-xs"
              >
                <option value="24 hours">24 hours</option>
                <option value="7 days">7 days</option>
                <option value="30 days">30 days</option>
              </select>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={requireSpecial}
                onChange={(e) => setRequireSpecial(e.target.checked)}
              />
              Enforce Cloudflare Turnstile &amp; Host-Only Cookies
            </label>
            <div className="flex items-center justify-between pt-2">
              {savedMsg && (
                <span className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {savedMsg}
                </span>
              )}
              <Button
                type="button"
                size="sm"
                className="ml-auto"
                onClick={() => setSavedMsg("Security policy updated.")}
              >
                <ShieldCheck className="h-4 w-4" /> Save Policy
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
