import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { SupportClient } from "@/components/saas/SupportClient";
import { buildSubdomainUrl, getAppDomain, getRequestHost, getRequestProto } from "@/lib/host";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Helpdesk & Onboarding Support | CampusCore ERP",
  description:
    "Search CampusCore onboarding guides on DNS, Excel import, fees, and roles, or submit a priority support ticket to our engineering team.",
  path: "/support",
});

export default async function SupportPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);
  const platformBrand = await getCachedPlatformBranding();

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-bold text-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={platformBrand.logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-8 w-8 rounded-full object-contain bg-white p-0.5 border border-slate-200"
            />
            <span>CampusCore <span className="text-red-600">Support</span></span>
          </Link>
          <div className="flex gap-4 text-xs font-semibold text-slate-600">
            <a href={`${getRequestProto(hdrs, host)}://${getAppDomain()}/book-demo`} className="hover:text-slate-900">Book Free Demo</a>
            <a href={buildSubdomainUrl("status", "/", host)} className="hover:text-slate-900">System Status</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Helpdesk &amp; Onboarding Center</h1>
          <p className="mt-2 text-sm text-slate-600">
            Search quick setup guides or submit a priority support ticket directly to our engineering team.
          </p>
        </div>
        <SupportClient />
      </main>
    </div>
  );
}
