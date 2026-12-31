"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { School, ArrowRight, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { TurnstileWidget } from "@/components/ui/TurnstileWidget";

const DEMO_ACCOUNTS_BY_SLUG: Record<
  string,
  Array<{ role: string; email: string; password: string }>
> = {
  sunrise: [
    { role: "Principal / Admin", email: "admin@sunrise.edu", password: "Admin@1234" },
    { role: "Teacher", email: "teacher@sunrise.edu", password: "Admin@1234" },
    { role: "Student", email: "student@sunrise.edu", password: "Admin@1234" },
    { role: "Parent", email: "parent@sunrise.com", password: "Password@123" },
    { role: "Accountant", email: "accountant@sunrise.com", password: "Password@123" },
    { role: "Gatekeeper", email: "gatekeeper@sunrise.com", password: "Password@123" },
  ],
  "sunrise-west": [
    { role: "Branch Admin", email: "admin@sunrise-west.com", password: "Password@123" },
  ],
};

export interface BrandedSchoolInfo {
  name: string;
  slug: string;
  logoUrl: string | null;
  loginBgUrl?: string | null;
  primaryColor?: string | null;
  city: string | null;
  board: string;
}

export interface PlatformBrandingInfo {
  platformName: string;
  logoUrl: string | null;
  loginBgUrl: string | null;
  primaryColor: string;
}

export function LoginClient({
  mode,
  school,
  platformBranding,
}: {
  mode: "PLATFORM_ADMIN" | "SCHOOL_TENANT";
  school?: BrandedSchoolInfo | null;
  platformBranding?: PlatformBrandingInfo | null;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isPlatformAdmin = mode === "PLATFORM_ADMIN";

  const schoolDemoAccounts = school?.slug
    ? DEMO_ACCOUNTS_BY_SLUG[school.slug] ?? []
    : [];

  const [email, setEmail] = useState(
    isPlatformAdmin
      ? "superadmin@campuscore.website"
      : schoolDemoAccounts[0]?.email ?? ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileReset, setTurnstileReset] = useState(0);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotStep, setForgotStep] = useState<"request" | "reset">("request");
  const [forgotOtp, setForgotOtp] = useState("");
  const [forgotNewPassword, setForgotNewPassword] = useState("");
  const [forgotMsg, setForgotMsg] = useState("");
  const handleTurnstileToken = useCallback((t: string) => setTurnstileToken(t), []);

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
        body: JSON.stringify({
          email: loginEmail,
          password: loginPassword,
          turnstileToken,
        }),
      });
      const data = await res.json().catch(() => ({} as Record<string, string>));
      if (!res.ok) {
        setError(data.error ?? `Login failed (HTTP ${res.status})`);
        setLoading(false);
        setTurnstileReset((n) => n + 1);
        return;
      }
      if (data.mustChangePassword && data.token) {
        sessionStorage.setItem("campuscore_pw_change_token", String(data.token));
        window.location.assign(data.redirectTo || "/change-password");
        return;
      }
      window.location.assign(data.redirectTo);
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
      setTurnstileReset((n) => n + 1);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await performLogin(email, password);
  }

  const activeBgUrl = isPlatformAdmin ? platformBranding?.loginBgUrl : school?.loginBgUrl;
  const activeLogoUrl = isPlatformAdmin ? platformBranding?.logoUrl : school?.logoUrl;
  const hasCustomBg = Boolean(activeBgUrl);
  const brandPrimary = isPlatformAdmin
    ? platformBranding?.primaryColor || undefined
    : school?.primaryColor || undefined;

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden px-4 py-10"
      style={
        hasCustomBg
          ? {
              backgroundColor: "#0f172a",
              backgroundImage: `url("${activeBgUrl}")`,
              backgroundSize: "cover",
              backgroundPosition: "center",
            }
          : {
              backgroundColor: "#1a1113",
              backgroundImage:
                "radial-gradient(circle at 20% 20%, rgba(220, 38, 38, 0.38), transparent 45%), radial-gradient(circle at 80% 15%, rgba(190, 18, 60, 0.28), transparent 40%), linear-gradient(180deg, rgba(24, 15, 18, 0.78) 0%, rgba(36, 20, 25, 0.88) 55%, rgba(15, 15, 20, 0.95) 100%)",
            }
      }
    >
      {/* Dark contrast gradient overlay when custom campus background photo is set */}
      {hasCustomBg && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-br from-slate-950/80 via-slate-900/70 to-slate-950/90"
        />
      )}

      {/* Subtle architectural campus grid backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.12) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      <div className="relative z-10 w-full max-w-5xl space-y-8">
        {/* Top Institutional Welcome Banner */}
        <div className="flex flex-col items-center text-center text-white">
          <div className="mb-4 rounded-full bg-white/20 p-2 backdrop-blur-md shadow-xl ring-1 ring-white/30">
            <div className="flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-white shadow-inner">
              {activeLogoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={activeLogoUrl}
                  alt={isPlatformAdmin ? platformBranding?.platformName ?? "CampusCore" : school?.name ?? "School Logo"}
                  className="h-full w-full rounded-full object-contain p-1.5"
                />
              ) : isPlatformAdmin ? (
                <ShieldCheck className="h-10 w-10 text-rose-700" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src="/images/campuscore-logo.svg"
                  alt="CampusCore"
                  className="h-full w-full rounded-full object-contain p-1.5"
                />
              )}
            </div>
          </div>

          <p className="text-sm sm:text-base font-semibold uppercase tracking-[0.22em] text-white/90 drop-shadow">
            WELCOME TO
          </p>
          <h1 className="mt-1 max-w-2xl text-3xl sm:text-5xl font-bold tracking-tight text-white drop-shadow-md leading-tight">
            {isPlatformAdmin
              ? platformBranding?.platformName || "CampusCore Platform Control"
              : school?.name ?? "CampusCore ERP"}
          </h1>
          {!isPlatformAdmin && school && (
            <p className="mt-2 text-xs sm:text-sm font-medium text-slate-200/90 drop-shadow">
              {school.board}
              {school.city ? ` • ${school.city}` : ""}
            </p>
          )}
        </div>

        {/* Split Two-Panel Dark Glassmorphism Authentication Section */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_290px] items-stretch">
          {/* Left Card: Primary Credential Form */}
          <div className="rounded-2xl border border-white/15 bg-black/55 p-6 sm:p-8 backdrop-blur-md shadow-2xl flex flex-col justify-between">
            <div className="space-y-5">
              <h2 className="text-xl font-bold text-white">Sign in here</h2>

              {error && (
                <div className="rounded-lg border border-red-400/40 bg-red-950/70 px-3.5 py-2.5 text-xs font-medium text-red-100">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Side-by-side Email & Password inputs */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      isPlatformAdmin
                        ? "Super Admin email"
                        : "Registration id / email"
                    }
                    className="h-12 w-full rounded-lg bg-white px-4 text-sm text-slate-900 placeholder:text-slate-500 shadow-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                  />

                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Password"
                      className="h-12 w-full rounded-lg bg-white pl-4 pr-11 text-sm text-slate-900 placeholder:text-slate-500 shadow-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-700 hover:text-black cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>

                <TurnstileWidget
                  action="login"
                  theme="light"
                  onToken={handleTurnstileToken}
                  resetCounter={turnstileReset}
                />

                  <button
                    type="submit"
                    disabled={loading}
                    style={brandPrimary && !loading ? { backgroundColor: brandPrimary } : undefined}
                    className="flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-red-600 px-5 text-sm font-semibold text-white shadow-md hover:opacity-90 disabled:bg-slate-400/70 transition-all cursor-pointer"
                  >
                    {loading
                      ? "Signing in..."
                      : isPlatformAdmin
                      ? "Sign in to Platform Control"
                      : "Sign in"}
                    <ArrowRight className="h-4 w-4" />
                  </button>

                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href="/forgot-password"
                      className="text-xs font-medium text-red-200 hover:text-white underline"
                    >
                      Forgot password?
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotEmail(email);
                        setForgotStep("request");
                        setForgotMsg("");
                        setForgotOpen((prev) => !prev);
                      }}
                      className="text-xs font-medium text-red-200 hover:text-white underline cursor-pointer"
                    >
                      {forgotOpen ? "Close OTP Reset" : "Reset via OTP"}
                    </button>
                  </div>
                </form>

                {forgotOpen && (
                  <div className="rounded-lg border border-white/20 bg-slate-950/80 p-4 space-y-3 text-xs text-white">
                    <p className="font-semibold">Reset Password via Email OTP</p>
                    {forgotStep === "request" ? (
                      <div className="space-y-2">
                        <input
                          type="email"
                          value={forgotEmail}
                          onChange={(e) => setForgotEmail(e.target.value)}
                          placeholder="Registered email"
                          className="h-9 w-full rounded bg-white px-3 text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            setForgotMsg("");
                            const res = await fetch("/api/auth/forgot-password", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ step: "request", email: forgotEmail }),
                            });
                            const data = await res.json();
                            setForgotMsg(data.message ?? data.error ?? "");
                            if (res.ok) setForgotStep("reset");
                          }}
                          className="w-full rounded bg-red-600 py-2 font-semibold text-white hover:bg-red-500 cursor-pointer"
                        >
                          Send 6-Digit OTP
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <input
                          type="text"
                          value={forgotOtp}
                          onChange={(e) => setForgotOtp(e.target.value)}
                          placeholder="6-digit OTP"
                          className="h-9 w-full rounded bg-white px-3 text-slate-900"
                        />
                        <input
                          type="password"
                          value={forgotNewPassword}
                          onChange={(e) => setForgotNewPassword(e.target.value)}
                          placeholder="New password (min 6 chars)"
                          className="h-9 w-full rounded bg-white px-3 text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            setForgotMsg("");
                            const res = await fetch("/api/auth/forgot-password", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({
                                step: "reset",
                                email: forgotEmail,
                                otp: forgotOtp,
                                newPassword: forgotNewPassword,
                              }),
                            });
                            const data = await res.json();
                            setForgotMsg(data.message ?? data.error ?? "");
                            if (res.ok) {
                              setForgotOpen(false);
                              setForgotOtp("");
                              setForgotNewPassword("");
                            }
                          }}
                          className="w-full rounded bg-emerald-600 py-2 font-semibold text-white hover:bg-emerald-500 cursor-pointer"
                        >
                          Verify OTP &amp; Reset Password
                        </button>
                      </div>
                    )}
                    {forgotMsg && <p className="text-emerald-300">{forgotMsg}</p>}
                  </div>
                )}

              {/* 1-Click Demo Role Login */}
              {showDemoLogin && !isPlatformAdmin && schoolDemoAccounts.length > 0 && (
                <div className="border-t border-white/15 pt-4">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                    1-Click Demo Login
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {schoolDemoAccounts.map((acc) => (
                      <button
                        key={acc.email}
                        type="button"
                        disabled={loading}
                        onClick={() => {
                          setEmail(acc.email);
                          setPassword(acc.password);
                          performLogin(acc.email, acc.password);
                        }}
                        className="rounded-md border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        {acc.role}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {showDemoLogin && isPlatformAdmin && (
                <div className="border-t border-white/15 pt-4">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail("superadmin@campuscore.website");
                      setPassword("Admin@1234");
                      performLogin("superadmin@campuscore.website", "Admin@1234");
                    }}
                    className="w-full rounded-lg border border-rose-400/30 bg-rose-500/20 px-3 py-2 text-xs font-medium text-rose-100 hover:bg-rose-500/30 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    1-Click Super Admin Demo Login
                  </button>
                </div>
              )}
            </div>

            {/* Bottom Help Links Row */}
            <div className="mt-6 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200/90">
              {!isPlatformAdmin ? (
                <Link href="/admission-enquiry" className="hover:text-white hover:underline">
                  New Admission? Submit Online Enquiry
                </Link>
              ) : (
                <span>Platform Owner Access Only</span>
              )}
              <span className="text-slate-300">Need assistance? Contact School Admin</span>
            </div>
          </div>

          {/* Right Card: Social Sign-In ("Sign in with" + Circular Google G Button) */}
          <div className="rounded-2xl border border-white/15 bg-black/55 p-6 sm:p-8 backdrop-blur-md shadow-2xl flex flex-col justify-between">
            <h2 className="text-xl font-bold text-white">Sign in with</h2>

            <div className="my-8 flex flex-col items-center justify-center gap-3">
              <a
                href="/api/auth/google"
                aria-label="Sign in with Google"
                title="Continue with Google (Gmail)"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-xl hover:scale-105 transition-transform"
              >
                <svg className="h-8 w-8" viewBox="0 0 24 24" aria-hidden="true">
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
              </a>
              <span className="text-xs font-medium text-slate-300">
                Continue with Gmail
              </span>
            </div>

            <div className="text-center text-[11px] text-slate-400">
              Verified school email required
            </div>
          </div>
        </div>
      </div>

      {/* Bottom-Right Subtle Watermark */}
      <div className="relative z-10 mt-6 w-full max-w-5xl text-right text-xs text-slate-300/75">
        powered by <span className="font-semibold text-white/90">CampusCore</span>
      </div>
    </div>
  );
}
