import Link from "next/link";
import { cookies, headers } from "next/headers";
import { Sparkles } from "lucide-react";
import { DemoPortalClient } from "@/components/saas/DemoPortalClient";
import { verifyShortLivedToken } from "@/lib/auth";
import { buildSubdomainUrl, getAppDomain, getRequestHost, getRequestProto } from "@/lib/host";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";

export const dynamic = "force-dynamic";

export default async function DemoPortalPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);
  const proto = getRequestProto(hdrs, host);
  const rootUrl = `${proto}://${getAppDomain()}`;

  const cookieStore = await cookies();
  const unlockCookie = cookieStore.get("cc_demo_unlocked")?.value;
  const unlockPayload = unlockCookie
    ? await verifyShortLivedToken<{ unlocked?: boolean; purpose?: string }>(unlockCookie)
    : null;
  const initialUnlocked = Boolean(
    unlockPayload?.unlocked && unlockPayload.purpose === "demo_sandbox"
  );
  const requiresAccessCode = Boolean(process.env.DEMO_ACCESS_CODE?.trim());
  const platformBrand = await getCachedPlatformBranding();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={platformBrand.logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-9 w-9 rounded-full object-contain bg-white p-0.5 border border-slate-200"
            />
            <div>
              <p className="text-base font-bold text-slate-900 leading-none">CampusCore</p>
              <p className="text-[11px] text-slate-500">Interactive Live Sandbox</p>
            </div>
          </Link>
          <div className="flex items-center gap-3 text-xs font-semibold">
            <a href={buildSubdomainUrl("status", "/", host)} className="text-slate-600 hover:text-slate-900">System Status</a>
            <a href={buildSubdomainUrl("support", "/", host)} className="text-slate-600 hover:text-slate-900">Support</a>
            <a href={`${rootUrl}/book-demo`} className="rounded-lg bg-red-600 px-3.5 py-2 text-white hover:bg-red-500">
              Book Demo
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="mb-10 max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 border border-red-200">
            <Sparkles className="h-3.5 w-3.5" /> Sunrise Public School Live Demo Tenant
          </span>
          <h1 className="mt-4 text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900">
            Explore CampusCore ERP in 1 Click
          </h1>
          <p className="mt-3 text-base text-slate-600">
            No signup or password typing needed. Pick any role below to jump straight into a live, database-backed workspace on <span className="font-mono text-slate-800">sunrise.campuscore.website</span>.
          </p>
        </div>

        <DemoPortalClient
          initialUnlocked={initialUnlocked}
          requiresAccessCode={requiresAccessCode}
          bookDemoUrl={`${rootUrl}/book-demo`}
        />
      </main>
    </div>
  );
}
