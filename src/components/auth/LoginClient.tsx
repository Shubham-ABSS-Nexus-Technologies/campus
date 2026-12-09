"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { School, Lock, Mail, ArrowRight, ShieldCheck } from "lucide-react";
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
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                  />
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
