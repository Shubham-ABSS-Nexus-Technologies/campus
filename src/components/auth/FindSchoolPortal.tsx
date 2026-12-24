"use client";

import React, { useState } from "react";
import Link from "next/link";
import { School, ArrowRight, Globe, ShieldCheck } from "lucide-react";
import { Button, Card, CardContent, Input } from "@/components/ui/primitives";
import { buildSubdomainUrl, getAdminSubdomain, getAppDomain, isReservedSubdomain } from "@/lib/host";

export function FindSchoolPortal({
  currentHost,
  logoUrl,
}: {
  currentHost: string | null;
  logoUrl?: string | null;
}) {
  const [slug, setSlug] = useState("");
  const [error, setError] = useState("");

  const appDomain = getAppDomain();
  const displayDomain = appDomain === "localhost" ? "campuscore.website" : appDomain;
  const adminUrl = buildSubdomainUrl(getAdminSubdomain(), "/login", currentHost);

  const showDemoHint =
    process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN === "true" ||
    (process.env.NEXT_PUBLIC_ENABLE_DEMO_LOGIN !== "false" &&
      process.env.NODE_ENV !== "production");

  function handleContinue(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    const cleaned = slug
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9-]/g, "");

    if (cleaned.length < 2) {
      setError("Please enter a valid school code (e.g. sunrise).");
      return;
    }
    if (isReservedSubdomain(cleaned)) {
      setError(`"${cleaned}" is a reserved system subdomain. Enter your school code.`);
      return;
    }

    const targetUrl = buildSubdomainUrl(cleaned, "/login?portal=1", currentHost);
    const isAndroidApp =
      typeof navigator !== "undefined" &&
      navigator.userAgent.includes("CampusCoreAndroidApp");
    if (isAndroidApp) {
      window.location.href = targetUrl;
      return;
    }
    const opened = window.open(targetUrl, "_blank", "noopener,noreferrer");
    if (!opened) {
      window.location.href = targetUrl;
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 p-4">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center text-white">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center overflow-hidden rounded-full bg-white p-1.5 shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-full w-full rounded-full object-contain"
            />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Find Your School Portal</h1>
          <p className="mt-1 text-sm text-slate-300">
            Enter your school&apos;s unique CampusCore code to sign in to your dedicated campus portal.
          </p>
        </div>

        <Card className="border-slate-800 bg-white/95 backdrop-blur">
          <CardContent className="p-6 space-y-5">
            <form onSubmit={handleContinue} className="space-y-4">
              {error && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-xs font-medium text-red-700">
                  {error}
                </div>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  School Portal Code
                </label>
                <div className="flex items-center rounded-lg border border-slate-300 bg-white focus-within:ring-2 focus-within:ring-red-500 overflow-hidden">
                  <div className="pl-3 text-slate-400">
                    <Globe className="h-4 w-4" />
                  </div>
                  <Input
                    type="text"
                    required
                    value={slug}
                    onChange={(e) => setSlug(e.target.value)}
                    placeholder="sunrise"
                    className="border-0 focus-visible:ring-0 rounded-none"
                  />
                  <span className="bg-slate-100 border-l border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 whitespace-nowrap">
                    .{displayDomain}
                  </span>
                </div>
              </div>

              <Button type="submit" className="w-full" size="lg">
                Continue to School Portal
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            {showDemoHint && (
              <div className="border-t border-slate-200 pt-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Demo School Quick Jump
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const targetUrl = buildSubdomainUrl("sunrise", "/login?portal=1", currentHost);
                    const isAndroidApp =
                      typeof navigator !== "undefined" &&
                      navigator.userAgent.includes("CampusCoreAndroidApp");
                    if (isAndroidApp) {
                      window.location.href = targetUrl;
                      return;
                    }
                    const opened = window.open(targetUrl, "_blank", "noopener,noreferrer");
                    if (!opened) {
                      window.location.href = targetUrl;
                    }
                  }}
                  className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
                >
                  Open Sunrise Public School Portal (sunrise)
                </button>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
              <Link href="/" className="hover:text-red-600">
                ← Back to Home
              </Link>
              <a
                href={adminUrl}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-red-600"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                Platform Admin
              </a>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
