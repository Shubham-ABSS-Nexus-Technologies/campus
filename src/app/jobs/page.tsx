import Link from "next/link";
import { headers } from "next/headers";
import { JobsClient } from "@/components/saas/JobsClient";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";

export const dynamic = "force-dynamic";

export default async function JobsPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-bold text-slate-900">
            CampusCore <span className="text-red-600">Careers</span>
          </Link>
          <div className="flex gap-4 text-xs font-semibold text-slate-600">
            <a href={buildSubdomainUrl("hub", "/", host)} className="hover:text-slate-900">Campus Hub</a>
            <a href={buildSubdomainUrl("demo", "/", host)} className="hover:text-slate-900">Live Sandbox</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Careers &amp; Campus Hiring</h1>
          <p className="mt-2 text-sm text-slate-600">
            Join CampusCore Engineering or explore faculty and leadership openings across partner institutions.
          </p>
        </div>
        <JobsClient />
      </main>
    </div>
  );
}
