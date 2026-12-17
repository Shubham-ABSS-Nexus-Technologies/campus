"use client";

import React, { useState } from "react";
import { Button, Badge } from "@/components/ui/primitives";

export function TwoFactorToggleClient({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [saving, setSaving] = useState(false);

  async function toggle() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ twoFactorEnabled: !enabled }),
      });
      if (res.ok) setEnabled((v) => !v);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div>
        <p className="text-sm font-semibold text-slate-900">Email OTP Two-Factor Authentication</p>
        <p className="text-xs text-slate-500">Require a 6-digit one-time code sent to your email on every sign-in.</p>
      </div>
      <div className="flex items-center gap-3">
        <Badge variant={enabled ? "success" : "outline"}>{enabled ? "ENABLED" : "DISABLED"}</Badge>
        <Button onClick={toggle} disabled={saving} variant={enabled ? "outline" : "default"}>
          {saving ? "Saving..." : enabled ? "Disable 2FA" : "Enable 2FA"}
        </Button>
      </div>
    </div>
  );
}
