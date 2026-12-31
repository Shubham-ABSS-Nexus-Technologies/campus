"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";

const PW_CHANGE_STORAGE_KEY = "campuscore_pw_change_token";

function ChangePasswordForm() {
  const searchParams = useSearchParams();
  const [token, setToken] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const stored =
      typeof window !== "undefined" ? sessionStorage.getItem(PW_CHANGE_STORAGE_KEY) : null;
    const paramToken = searchParams.get("token") ?? "";
    setToken(stored || paramToken);
  }, [searchParams]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!token) {
      setError("Your temporary login session has expired. Please sign in again.");
      return;
    }
    if (newPassword.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Failed to update password.");
        return;
      }
      if (typeof window !== "undefined") {
        sessionStorage.removeItem(PW_CHANGE_STORAGE_KEY);
      }
      setSuccess(true);
      setTimeout(() => {
        window.location.assign(data.redirectTo ?? "/");
      }, 800);
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-white/10 bg-slate-900 p-8 text-white shadow-2xl space-y-5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-600">
          <KeyRound className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Password Change Required</h1>
          <p className="text-xs text-slate-400">
            Replace your temporary password before continuing to CampusCore
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-lg border border-red-400/40 bg-red-950/70 px-3 py-2 text-xs text-red-200">
          {error}
        </div>
      )}
      {success && (
        <div className="rounded-lg border border-emerald-400/40 bg-emerald-950/70 px-3 py-2.5 text-xs text-emerald-200">
          Password updated! Entering your portal...
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3">
        <input
          type="password"
          required
          minLength={8}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          placeholder="New password (min 8 chars)"
          className="h-11 w-full rounded-lg bg-white px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500"
        />
        <input
          type="password"
          required
          minLength={8}
          value={confirmPassword}
          onChange={(e) => setConfirmPassword(e.target.value)}
          placeholder="Confirm new password"
          className="h-11 w-full rounded-lg bg-white px-4 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-red-500"
        />
        <button
          type="submit"
          disabled={loading || success}
          className="flex h-11 w-full items-center justify-center rounded-lg bg-red-600 text-sm font-semibold text-white hover:bg-red-500 disabled:opacity-60 cursor-pointer"
        >
          {loading ? "Saving New Password..." : "Save Password & Continue"}
        </button>
      </form>

      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
      </Link>
    </div>
  );
}

export default function ChangePasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4">
      <Suspense fallback={<div className="text-sm text-slate-400">Loading...</div>}>
        <ChangePasswordForm />
      </Suspense>
    </div>
  );
}
