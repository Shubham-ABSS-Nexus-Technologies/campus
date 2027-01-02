import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, GraduationCap, School } from "lucide-react";
import { LandingPageClient } from "@/components/marketing/LandingPageClient";
import { buildPublicMetadata } from "@/lib/seo";
import {
  buildFaqPageJsonLd,
  buildOrganizationJsonLd,
  buildSoftwareApplicationJsonLd,
  serializeJsonLd,
} from "@/lib/seo/jsonld";
import { HOME_FAQS } from "@/lib/seo/marketing-faqs";

export const metadata: Metadata = buildPublicMetadata({
  title: "CampusCore — Branded School ERP & Parent Portal",
  description:
    "Launch your school's branded ERP portal in 24 hours with fees, attendance, exams, parent updates, 1-click Excel migration, and staff onboarding.",
  path: "/",
});

export default function HomePage() {
  const organizationJsonLd = buildOrganizationJsonLd();
  const softwareAppJsonLd = buildSoftwareApplicationJsonLd();
  const faqJsonLd = buildFaqPageJsonLd(HOME_FAQS);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(organizationJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(softwareAppJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      <LandingPageClient
        audienceCards={
          <section className="bg-white border-b border-slate-200 py-10">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 md:grid-cols-2">
              <Link
                href="/schools"
                className="premium-card group rounded-2xl border border-slate-200 bg-slate-50 p-6 hover:border-red-300 flex items-start justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600">
                    <School className="h-4 w-4" /> K-12 Institutions
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-red-600 transition-colors">
                    CampusCore for Schools
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Explore school workflows for CBSE, ICSE, and State Board campuses—admissions, attendance, fee daybook, NEP report cards, and transport.
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-red-600 transition-transform group-hover:translate-x-1 mt-1" />
              </Link>

              <Link
                href="/colleges"
                className="premium-card group rounded-2xl border border-slate-200 bg-slate-50 p-6 hover:border-red-300 flex items-start justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-600">
                    <GraduationCap className="h-4 w-4" /> Higher Education
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 group-hover:text-red-600 transition-colors">
                    CampusCore for Colleges &amp; Institutes
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    Explore college modules including SGPA transcripts, online MCQ exams, lab slots, placement drives, hostel, and payroll.
                  </p>
                </div>
                <ArrowRight className="h-5 w-5 shrink-0 text-red-600 transition-transform group-hover:translate-x-1 mt-1" />
              </Link>
            </div>
          </section>
        }
      />
    </>
  );
}
