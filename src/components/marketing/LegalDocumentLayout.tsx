"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  FileText,
  Lock,
  Mail,
  Printer,
  RefreshCw,
  Scale,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { MarketingShell } from "./MarketingShell";
import { ScrollReveal } from "./MotionPrimitives";

export interface LegalTocItem {
  id: string;
  label: string;
}

interface LegalDocumentLayoutProps {
  badge: string;
  title: string;
  subtitle: string;
  effectiveDate: string;
  jurisdiction?: string;
  toc: LegalTocItem[];
  nextDoc?: {
    href: string;
    label: string;
    desc: string;
  };
  children: React.ReactNode;
}

const LEGAL_TABS = [
  { href: "/privacy", match: ["/privacy", "/privacy-policy"], label: "Privacy Policy", icon: ShieldCheck },
  { href: "/terms", match: ["/terms"], label: "Terms of Service", icon: FileText },
  { href: "/refund-policy", match: ["/refund-policy"], label: "Refund Policy", icon: RefreshCw },
  { href: "/delete-account", match: ["/delete-account"], label: "Data Deletion", icon: Trash2 },
];

export function LegalDocumentLayout({
  badge,
  title,
  subtitle,
  effectiveDate,
  jurisdiction = "India · DPDP Act 2023 & IT Act 2000",
  toc,
  nextDoc,
  children,
}: LegalDocumentLayoutProps) {
  const pathname = usePathname();

  return (
    <MarketingShell>
      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 text-white py-12 sm:py-16 print:bg-white print:text-slate-900 print:py-4">
        <div
          aria-hidden="true"
          className="animate-float-slow pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-red-600/20 blur-3xl print:hidden"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-semibold text-red-200 print:border-slate-300 print:text-slate-700">
              <Scale className="h-3.5 w-3.5 text-red-400" /> {badge}
            </span>
            <button
              type="button"
              onClick={() => window.print()}
              className="glass-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-white cursor-pointer print:hidden"
            >
              <Printer className="h-3.5 w-3.5" /> Print / Save PDF
            </button>
          </div>

          <div className="max-w-3xl space-y-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed print:text-slate-700">
              {subtitle}
            </p>
            <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300 print:text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="h-3.5 w-3.5 text-emerald-400" />
                Operated by <strong className="text-white print:text-slate-900">CampusCore</strong>
              </span>
              <span>•</span>
              <span>Effective: {effectiveDate}</span>
              <span>•</span>
              <span>{jurisdiction}</span>
            </div>
          </div>

          {/* Legal Document Switcher Tabs */}
          <div className="flex flex-wrap gap-2 pt-2 print:hidden">
            {LEGAL_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.match.includes(pathname);
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold transition-all ${
                    isActive
                      ? "glass-btn-primary text-white"
                      : "bg-white/10 text-slate-200 border border-white/15 hover:bg-white/15"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Main Legal Body */}
      <section className="py-12 sm:py-16 bg-slate-50 print:bg-white print:py-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-8 lg:grid-cols-12 items-start">
          {/* Left Sticky Sidebar */}
          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24 print:hidden">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                On This Page
              </p>
              <nav className="space-y-1.5">
                {toc.map((item) => (
                  <a
                    key={item.id}
                    href={`#${item.id}`}
                    className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-red-50 hover:text-red-700 transition-colors"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>

            <ScrollReveal>
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/marketing/legal-governance.jpg"
                  alt="School trust legal and compliance governance review"
                  loading="lazy"
                  decoding="async"
                  className="h-40 w-full object-cover"
                />
                <div className="p-5 space-y-3">
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Lock className="h-3 w-3" /> Grievance &amp; Compliance Desk
                  </div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Data Protection &amp; Legal Contact
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    For DPDP Act requests, school trust contracts, GST invoicing, or refund verifications, reach our Grievance &amp; Compliance Officer directly:
                  </p>
                  <div className="space-y-1.5 text-xs text-slate-700 pt-1 border-t border-slate-100">
                    <p>
                      <strong>Platform:</strong> CampusCore ERP
                    </p>
                    <p>
                      <strong>Platform:</strong> CampusCore ERP
                    </p>
                    <a
                      href="mailto:support@campuscore.website"
                      className="inline-flex items-center gap-1.5 font-semibold text-red-600 hover:underline pt-1"
                    >
                      <Mail className="h-3.5 w-3.5" /> support@campuscore.website
                    </a>
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-500 pt-1">
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Acknowledgement within 48 hours
                    </li>
                    <li className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                      Full tenant export available anytime
                    </li>
                  </ul>
                </div>
              </div>
            </ScrollReveal>
          </aside>

          {/* Right Document Content */}
          <div className="lg:col-span-8 space-y-6">
            <article className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-8 print:border-0 print:shadow-none print:p-0">
              {children}
            </article>

            {nextDoc && (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 print:hidden">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Related Compliance Document
                  </p>
                  <h3 className="text-base font-bold text-slate-900 mt-0.5">{nextDoc.label}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{nextDoc.desc}</p>
                </div>
                <Link
                  href={nextDoc.href}
                  className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-xs font-semibold text-white shrink-0"
                >
                  Read Document <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
