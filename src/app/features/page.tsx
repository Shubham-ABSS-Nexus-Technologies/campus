import Link from "next/link";
import {
  ArrowRight,
  Database,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  Headphones,
  IndianRupee,
  Sparkles,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";

export const metadata = {
  title: "Features | CampusCore School & College ERP",
  description:
    "White-label school portals, bulk Excel import with Failed Rows Report, Academic Rollover, Fee Daybook, and dedicated onboarding.",
};

const FEATURES = [
  {
    icon: Globe,
    title: "White-Label Subdomain & Login Branding",
    desc: "Every school gets its own branded portal (yourschool.campuscore.website) with custom logo, campus background photo on the login screen, and primary brand color.",
  },
  {
    icon: FileSpreadsheet,
    title: "Bulk Excel Import + Failed Rows Report",
    desc: "Download formatted .xlsx templates for Students, Staff, Classes, Fees, Library, Hostel, and Transport. Upload up to 2,000 rows and download a Failed Rows Report (.xlsx) for any errors.",
  },
  {
    icon: GraduationCap,
    title: "1-Click Academic Rollover & Alumni Directory",
    desc: "Promote entire classes to the next academic session in one transaction while graduating final-year batches into a searchable Alumni Network Directory.",
  },
  {
    icon: IndianRupee,
    title: "Fee Concessions, Receipts & Daily Daybook",
    desc: "Manage scholarships, Razorpay UPI checkout, and offline Cash/Cheque counter receipts with an Accountant Daybook and 1-click CSV export.",
  },
  {
    icon: Database,
    title: "Automated Daily Backups & Role Permissions",
    desc: "Strict school_id tenant isolation, AES-256-GCM encryption for Aadhaar/PAN/salaries, granular RBAC permissions, and immutable audit logs.",
  },
  {
    icon: Headphones,
    title: "Dedicated Onboarding & Support",
    desc: "Fast guided setup and live training for school principals, office clerks, accountants, and teachers—go live in under 24 hours.",
  },
];

export default function FeaturesPage() {
  return (
    <MarketingShell>
      <section className="bg-slate-950 text-white py-14 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-6 space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/15 border border-red-400/30 px-3 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5" /> Complete K-12 &amp; College ERP Suite
            </span>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Why Schools Switch to CampusCore
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Replace disconnected Excel sheets and legacy software with one unified, fast, white-label school operating system.
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <Link
                href="/book-demo"
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-6 py-3 text-sm font-semibold text-white hover:bg-red-500"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="https://demo.campuscore.website"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 px-6 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Try Live Sandbox
              </a>
            </div>
          </div>

          <div className="lg:col-span-6 overflow-hidden rounded-2xl border border-slate-700 bg-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/marketing/features-excel.jpg"
              alt="Excel spreadsheet transforming into digital school ERP cards"
              className="h-72 w-full object-cover"
            />
          </div>
        </div>
      </section>

      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div
                key={f.title}
                className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs hover:border-red-300 hover:shadow-md transition-all"
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-red-50 text-red-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900">{f.title}</h2>
                <p className="mt-2 text-xs sm:text-sm text-slate-600 leading-relaxed">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </MarketingShell>
  );
}
