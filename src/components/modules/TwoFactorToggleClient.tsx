"use client";

import React, { useState } from "react";
import { Button, Badge, Input } from "@/components/ui/primitives";

export function TwoFactorToggleClient({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useState(initialEnabled);
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  async function submitToggle(e: React.FormEvent) {
    e.preventDefault();
    if (!password) return;
    setError("");
    setSaving(true);
    try {
      const res = await fetch("/api/profile/security", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ twoFactorEnabled: !enabled, password }),
      });
      const data = await res.json().catch(() => ({}));
      setPassword("");
      if (!res.ok) {
        setError(data.error ?? "Failed to update security settings.");
        return;
      }
      setEnabled(Boolean(data.twoFactorEnabled));
      setConfirming(false);
    } catch {
      setPassword("");
      setError("Network error. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-900">Email OTP Two-Factor Authentication</p>
          <p className="text-xs text-slate-500">Require a 6-digit one-time code sent to your email on every sign-in.</p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={enabled ? "success" : "outline"}>{enabled ? "ENABLED" : "DISABLED"}</Badge>
          {!confirming && (
            <Button
              type="button"
              onClick={() => {
                setConfirming(true);
                setError("");
                setPassword("");
              }}
              variant={enabled ? "outline" : "default"}
            >
              {enabled ? "Disable 2FA" : "Enable 2FA"}
            </Button>
          )}
        </div>
      </div>

      {confirming && (
        <form
          onSubmit={submitToggle}
          className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
        >
          <Input
            type="password"
            required
            placeholder="Enter current password to confirm"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="max-w-xs bg-white"
          />
          <Button type="submit" disabled={saving || !password}>
            {saving ? "Saving..." : enabled ? "Confirm Disable" : "Confirm Enable"}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={() => {
              setConfirming(false);
              setPassword("");
              setError("");
            }}
          >
            Cancel
          </Button>
          {error && <p className="w-full text-xs font-medium text-red-600">{error}</p>}
        </form>
      )}
    </div>
  );
}
