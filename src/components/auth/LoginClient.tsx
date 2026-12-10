"use client";

import React, { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { School, Lock, Mail, ArrowRight, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { Button, Card, CardContent, Input } from "@/components/ui/primitives";

const DEMO_ACCOUNTS_BY_SLUG: Record<
  string,
  Array<{ role: string; email: string }>
> = {
  sunrise: [
    { role: "Principal / Admin", email: "admin@sunrise.com" },
    { role: "Teacher", email: "teacher@sunrise.com" },
    { role: "Student", email: "student@sunrise.com" },
    { role: "Parent", email: "parent@sunrise.com" },
    { role: "Accountant", email: "accountant@sunrise.com" },
    { role: "Gatekeeper", email: "gatekeeper@sunrise.com" },
  ],
  "sunrise-west": [
    { role: "Branch Admin", email: "admin@sunrise-west.com" },
  ],
};

export interface BrandedSchoolInfo {
  name: string;
  slug: string;
  logoUrl: string | null;
  city: string | null;
  board: string;
}

export function LoginClient({
  mode,
  school,
}: {
  mode: "PLATFORM_ADMIN" | "SCHOOL_TENANT";
  school?: BrandedSchoolInfo | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPlatformAdmin = mode === "PLATFORM_ADMIN";

  const schoolDemoAccounts = school?.slug
    ? DEMO_ACCOUNTS_BY_SLUG[school.slug] ?? []
    : [];

  const [email, setEmail] = useState(
    isPlatformAdmin
      ? "superadmin@campus.com"
      : schoolDemoAccounts[0]?.email ?? ""
  );
  const [password, setPassword] = useState("Password@123");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const errParam = searchParams.get("error");
    if (!errParam) return;
    const errorMessages: Record<string, string> = {
      google_not_configured:
        "Google Sign-In is not configured yet. Please add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET in environment settings, or sign in with email & password.",
      google_auth_failed: "Google authentication failed or was cancelled. Please try again.",
      account_not_found: "No active CampusCore account found for that Google email.",
      tenant_mismatch: "Your Google account belongs to a different school portal.",
      super_admin_only: "Only Platform Super Admin accounts can sign in here.",
      super_admin_blocked: "Platform Super Admin must sign in on the admin portal.",
      school_suspended: "This school account is currently suspended.",
    };
    setError(errorMessages[errParam] ?? "Authentication error. Please try again.");
  }, [searchParams]);

  const showDemoLogin =
    process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true" ||
    (process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN !== "false" &&
      process.env.NODE_ENV !== "production");

  async function performLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Login failed");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo);
      router.refresh();
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await performLogin(email, password);
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-blue-950 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center text-white">
          <div
            className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl shadow-lg overflow-hidden ${
              isPlatformAdmin ? "bg-indigo-600" : "bg-blue-600"
            }`}
          >
            {school?.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={school.logoUrl}
                alt={school.name}
                className="h-full w-full object-cover"
              />
            ) : isPlatformAdmin ? (
              <ShieldCheck className="h-6 w-6 text-white" />
            ) : (
              <School className="h-6 w-6 text-white" />
            )}
          </div>

          {isPlatformAdmin ? (
            <>
              <h1 className="text-2xl font-bold tracking-tight">
                CampusCore Platform Control
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                Super Admin Authentication Only
              </p>
            </>
          ) : (
            <>
              <h1 className="text-2xl font-bold tracking-tight">
                {school?.name ?? "CampusCore ERP"}
              </h1>
              <p className="mt-1 text-sm text-slate-300">
                {school
                  ? `${school.board}${school.city ? ` • ${school.city}` : ""} — School Portal`
                  : "Unified Multi-Tenant K-12 School Management"}
              </p>
            </>
          )}
        </div>

        <Card className="border-slate-800 bg-white/95 backdrop-blur">
          <CardContent className="p-6 space-y-5">
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Email Address</label>
                <div className="relative">
                  <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    placeholder={
                      isPlatformAdmin ? "superadmin@campus.com" : "you@school.com"
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Password</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                  <Input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-2.5 top-2 rounded p-0.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <Button type="submit" className="w-full" size="lg" disabled={loading}>
                {loading
                  ? "Signing in..."
                  : isPlatformAdmin
                  ? "Sign In to Platform Control"
                  : "Sign In to School Portal"}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-[11px] uppercase">
                <span className="bg-white px-2 text-slate-400 font-medium">or</span>
              </div>
            </div>

            <a
              href="/api/auth/google"
              className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition-colors"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
                />
                <path
                  fill="#34A853"
                  d="M3.3 7.5l3.2 2.3C7.4 7.7 9.5 6.2 12 6.2c1.9 0 3.2.8 3.9 1.5l2.7-2.6C16.9 3.2 14.7 2.2 12 2.2 8.2 2.2 4.9 4.4 3.3 7.5z"
                />
                <path
                  fill="#FBBC05"
                  d="M12 21.8c2.6 0 4.9-.9 6.5-2.4l-3-2.5c-.8.6-1.9 1-3.5 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.5c1.6 3.2 4.9 5.5 8.8 5.5z"
                />
                <path
                  fill="#4285F4"
                  d="M21.4 12.2c0-.6-.1-1.1-.2-1.6H12v3.9h5.5c-.3 1.3-1.1 2.4-2.2 3.1l3 2.5c1.8-1.6 3.1-4.1 3.1-7.9z"
                />
              </svg>
              Continue with Google (Gmail)
            </a>

            {showDemoLogin && !isPlatformAdmin && schoolDemoAccounts.length > 0 && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  1-Click Demo Login (Password: Password@123)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {schoolDemoAccounts.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword("Password@123");
                        performLogin(acc.email, "Password@123");
                      }}
                      className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      {acc.role}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showDemoLogin && isPlatformAdmin && (
              <div className="border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setEmail("superadmin@campus.com");
                    setPassword("Password@123");
                    performLogin("superadmin@campus.com", "Password@123");
                  }}
                  className="w-full rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[11px] font-medium text-indigo-700 hover:bg-indigo-100 transition-colors cursor-pointer disabled:opacity-50"
                >
                  1-Click Super Admin Demo Login
                </button>
              </div>
            )}

            {!isPlatformAdmin && (
              <div className="text-center text-xs text-slate-500">
                Looking for admission?{" "}
                <Link
                  href="/admission-enquiry"
                  className="font-semibold text-blue-600 hover:underline"
                >
                  Submit Online Enquiry
                </Link>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
