import Link from "next/link";
import { ShieldCheck, Lock, Database, FileCheck, ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";

export const metadata = {
  title: "About & Security | CampusCore by ABS Nexus Technologies",
  description:
    "Learn how ABS Nexus Technologies secures multi-tenant Indian school data with AES-256-GCM encryption, daily backups, and strict RBAC.",
};

export default function AboutPage() {
  return (
    <MarketingShell>
      <section className="bg-slate-950 text-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <ShieldCheck className="h-3.5 w-3.5" /> Operated by ABS Nexus Technologies
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold">
              Bank-Grade Data Security Built for Indian Schools &amp; Colleges
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              CampusCore is engineered by ABS Nexus Technologies to give every school its own isolated digital campus—combining effortless daily usability with strict privacy and auditability.
            </p>
            <div className="pt-2">
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500"
              >
                Talk to Our Team <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-slate-700 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/marketing/about-security.jpg"
              alt="Cloud data security shield protecting school servers"
              className="h-72 w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
            <Database className="h-7 w-7 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Daily Encrypted Backups</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Automated PostgreSQL backups plus on-demand campus data export for complete peace of mind.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
            <Lock className="h-7 w-7 text-red-600" />
            <h2 className="text-base font-bold text-slate-900">AES-256-GCM Encryption</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Sensitive PII including Aadhaar, PAN, and staff salary figures are encrypted at rest.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
            <FileCheck className="h-7 w-7 text-amber-600" />
            <h2 className="text-base font-bold text-slate-900">Immutable Audit Logs</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every fee receipt, concession, marks change, and gate pass approval is logged with user &amp; timestamp.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
            <ShieldCheck className="h-7 w-7 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-900">India DPDP Act Ready</h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Strict school_id tenant isolation ensures one school&apos;s data is never visible to another.
            </p>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
