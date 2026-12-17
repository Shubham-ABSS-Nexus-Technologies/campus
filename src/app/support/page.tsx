import Link from "next/link";
import { SupportClient } from "@/components/saas/SupportClient";

export default function SupportPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-bold text-slate-900">
            CampusCore <span className="text-red-600">Support</span>
          </Link>
          <div className="flex gap-4 text-xs font-semibold text-slate-600">
            <Link href="/demo-portal" className="hover:text-slate-900">Live Sandbox</Link>
            <Link href="/status" className="hover:text-slate-900">System Status</Link>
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
