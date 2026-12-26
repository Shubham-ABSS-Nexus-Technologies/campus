import Link from "next/link";
import { cookies, headers } from "next/headers";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { DemoPortalClient } from "@/components/saas/DemoPortalClient";
import { verifyShortLivedToken } from "@/lib/auth";
import { buildSubdomainUrl, getAppDomain, getRequestHost, getRequestProto } from "@/lib/host";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Live Interactive Sandbox | CampusCore ERP",
  description:
    "Explore CampusCore K-12 & College ERP live across all 7 role portals in 1 click on sunrise.campuscore.website.",
};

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
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Frosted Sticky Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={platformBrand.logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-9 w-9 rounded-full object-contain bg-white p-0.5 border border-slate-200 shadow-xs"
            />
            <div>
              <p className="text-base font-bold text-slate-900 leading-none">CampusCore</p>
              <p className="text-[11px] font-medium text-slate-500">Interactive Live Sandbox</p>
            </div>
          </Link>

          <div className="flex items-center gap-3 sm:gap-5 text-xs font-semibold">
            <a
              href={rootUrl}
              className="hidden sm:inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 transition-colors"
            >
              Main Website <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href={buildSubdomainUrl("status", "/", host)}
              className="hidden md:inline text-slate-600 hover:text-slate-900 transition-colors"
            >
              System Status
            </a>
            <a
              href={buildSubdomainUrl("support", "/", host)}
              className="hidden sm:inline text-slate-600 hover:text-slate-900 transition-colors"
            >
              Support
            </a>
            <a
              href={`${rootUrl}/book-demo`}
              className="glass-btn-primary rounded-xl px-4 py-2 text-white"
            >
              Book Free Demo
            </a>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <DemoPortalClient
          initialUnlocked={initialUnlocked}
          requiresAccessCode={requiresAccessCode}
          bookDemoUrl={`${rootUrl}/book-demo`}
          rootUrl={rootUrl}
        />
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-xs text-slate-500">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-wrap items-center justify-between gap-4">
          <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            CampusCore Live Demo Sandbox · Isolated Sample Tenant
          </span>
          <div className="flex items-center gap-4">
            <a href={`${rootUrl}/privacy`} className="hover:text-slate-900">Privacy</a>
            <a href={`${rootUrl}/terms`} className="hover:text-slate-900">Terms</a>
            <a href={`${rootUrl}/pricing`} className="hover:text-slate-900">Pricing</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
