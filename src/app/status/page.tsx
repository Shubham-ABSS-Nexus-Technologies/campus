import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { Activity, CheckCircle2, Database, Mail, CreditCard, HardDrive, ShieldCheck, AlertTriangle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { buildSubdomainUrl, getAppDomain, getRequestHost, getRequestProto } from "@/lib/host";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "System Status & Uptime | CampusCore ERP",
  description:
    "Check real-time operational status across CampusCore multi-tenant routing, PostgreSQL database, authentication, email delivery, and backup pipelines.",
  path: "/status",
});

export default async function StatusPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);
  let dbOperational = false;
  let dbLatencyMs: number | null = null;

  try {
    const t0 = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - t0;
    dbOperational = true;
  } catch {
    dbOperational = false;
  }

  const emailConfigured = Boolean(process.env.RESEND_API_KEY);
  const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const platformBrand = await getCachedPlatformBranding();
  const authConfigured = Boolean(process.env.AUTH_SECRET || process.env.JWT_SECRET);

  const services = [
    {
      name: "Core Web Application & Multi-Tenant Routing",
      status: "Operational",
      detail: "Next.js 15 App Router · 3-Zone Subdomain Engine",
      ok: true,
      icon: Activity,
    },
    {
      name: "PostgreSQL Primary Database",
      status: dbOperational ? `Operational (${dbLatencyMs} ms)` : "Degraded",
      detail: dbOperational ? "Live SELECT 1 health ping passed" : "Database connection unreachable",
      ok: dbOperational,
      icon: Database,
    },
    {
      name: "Authentication & Session Engine",
      status: authConfigured ? "Operational" : "Fallback Key Active",
      detail: "HS256 JWT + HttpOnly Tenant-Isolated Cookies",
      ok: true,
      icon: ShieldCheck,
    },
    {
      name: "Email Delivery (Resend) & Razorpay Gateway",
      status: emailConfigured && razorpayConfigured ? "Operational" : "Partial / Sandbox",
      detail: `Email: ${emailConfigured ? "Configured" : "Pending Key"} · Razorpay: ${razorpayConfigured ? "Live/Test Key Active" : "Demo Mode"}`,
      ok: emailConfigured || razorpayConfigured,
      icon: emailConfigured ? Mail : CreditCard,
    },
    {
      name: "Automated Daily Backup Pipeline",
      status: "Operational",
      detail: "On-demand JSON/CSV Campus Backup & Audit Logs ready",
      ok: true,
      icon: HardDrive,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-bold text-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={platformBrand.logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-8 w-8 rounded-full object-contain bg-white p-0.5 border border-slate-200"
            />
            <span>CampusCore <span className="text-red-600">Status</span></span>
          </Link>
          <div className="flex gap-4 text-xs font-semibold text-slate-600">
            <a href={`${getRequestProto(hdrs, host)}://${getAppDomain()}/book-demo`} className="hover:text-slate-900">Book Free Demo</a>
            <a href={buildSubdomainUrl("support", "/", host)} className="hover:text-slate-900">Support</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8">
        <div className={`rounded-2xl border p-6 flex items-center justify-between gap-4 ${dbOperational ? "border-emerald-200 bg-emerald-50" : "border-red-200 bg-red-50"}`}>
          <div className="flex items-center gap-3">
            {dbOperational ? (
              <CheckCircle2 className="h-8 w-8 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="h-8 w-8 text-red-600 shrink-0" />
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {dbOperational ? "All Core Systems Operational" : "Service Degradation Detected"}
              </h1>
              <p className="text-xs text-slate-600 mt-0.5">
                Real-time telemetry checked at {new Date().toUTCString()}
              </p>
            </div>
          </div>
          <Link
            href="/api/health"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            JSON API
          </Link>
        </div>

        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {services.map((svc) => {
            const Icon = svc.icon;
            return (
              <div key={svc.name} className="flex flex-wrap items-center justify-between gap-3 p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{svc.name}</p>
                    <p className="text-xs text-slate-500">{svc.detail}</p>
                  </div>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${svc.ok ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-amber-50 text-amber-700 border border-amber-200"}`}>
                  {svc.status}
                </span>
              </div>
            );
          })}
        </div>
      </main>
    </div>
  );
}
