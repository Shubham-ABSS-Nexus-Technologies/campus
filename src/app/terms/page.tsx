import Link from "next/link";
import { ArrowLeft, FileText, School } from "lucide-react";

export const metadata = {
  title: "Terms of Service | CampusCore ERP",
  description:
    "Terms of Service governing CampusCore multi-tenant school and college ERP subscriptions operated by ABS Nexus Technologies.",
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-red-600"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CampusCore
          </Link>
          <Link href="/privacy" className="text-xs font-semibold text-red-600 hover:underline">
            Privacy Policy →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Terms of Service</h1>
              <p className="text-xs text-slate-500">
                Operated by ABS Nexus Technologies · Effective December 2026
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">1. Platform License &amp; Tenant Isolation</h2>
            <p>
              CampusCore provides a cloud-based multi-tenant School &amp; College ERP (`*.campuscore.website`)
              licensed per active student seat. Each institution retains full ownership of its student,
              staff, academic, and financial records stored in its isolated tenant workspace.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">2. Acceptable Use &amp; Account Security</h2>
            <p>
              School Administrators are responsible for assigning appropriate Role-Based Access Control (RBAC)
              permissions to staff, teachers, accountants, and parents. Automated scraping, unauthorized
              cross-tenant access attempts, or sharing privileged admin credentials is strictly prohibited.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">3. Billing, Uptime &amp; Data Export</h2>
            <p>
              Subscriptions are billed monthly or annually in Indian Rupees (INR). Institutions may export
              their student, fee, and attendance records anytime via Excel/CSV or on-demand campus backup.
            </p>
          </section>

          <div className="border-t border-slate-100 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <School className="h-4 w-4 text-red-600" /> CampusCore by ABS Nexus Technologies
            </span>
            <Link href="/refund-policy" className="text-red-600 hover:underline font-semibold">
              View Refund Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
