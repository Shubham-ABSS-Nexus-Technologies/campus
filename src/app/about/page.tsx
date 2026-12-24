import Link from "next/link";
import { ShieldCheck, Lock, Database, FileCheck, ArrowRight } from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { ScrollReveal } from "@/components/marketing/MotionPrimitives";

export const metadata = {
  title: "About & Security | CampusCore by ABS Nexus Technologies",
  description:
    "Learn how ABS Nexus Technologies secures multi-tenant Indian school data with AES-256-GCM encryption, daily backups, and strict RBAC.",
};

export default function AboutPage() {
  return (
    <MarketingShell>
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-slate-950 text-white py-16">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 right-10 h-72 w-72 rounded-full bg-red-600/20 blur-3xl"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-4 animate-fade-slide-up">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3 py-1 text-xs font-semibold text-red-200">
              <ShieldCheck className="h-3.5 w-3.5 text-red-400" /> Operated by ABS Nexus Technologies
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold leading-tight">
              Bank-Grade Data Security Built for Indian Schools &amp; Colleges
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              CampusCore is engineered by ABS Nexus Technologies to give every school its own isolated digital campus—combining effortless daily usability with strict privacy and auditability.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/book-demo"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Talk to Our Team <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/features"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Explore Features
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl animate-fade-slide-up" style={{ animationDelay: "120ms" }}>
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
          <ScrollReveal delayMs={0}>
            <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
              <Database className="h-7 w-7 text-emerald-600" />
              <h2 className="text-base font-bold text-slate-900">Daily Encrypted Backups</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Automated PostgreSQL backups plus on-demand campus data export for complete peace of mind.
              </p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={80}>
            <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
              <Lock className="h-7 w-7 text-red-600" />
              <h2 className="text-base font-bold text-slate-900">AES-256-GCM Encryption</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Sensitive PII including Aadhaar, PAN, and staff salary figures are encrypted at rest.
              </p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={160}>
            <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
              <FileCheck className="h-7 w-7 text-amber-600" />
              <h2 className="text-base font-bold text-slate-900">Immutable Audit Logs</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Every fee receipt, concession, marks change, and gate pass approval is logged with user &amp; timestamp.
              </p>
            </div>
          </ScrollReveal>
          <ScrollReveal delayMs={240}>
            <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-2">
              <ShieldCheck className="h-7 w-7 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">India DPDP Act Ready</h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Strict school_id tenant isolation ensures one school&apos;s data is never visible to another.
              </p>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </MarketingShell>
  );
}
