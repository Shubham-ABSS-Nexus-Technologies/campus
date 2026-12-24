import Link from "next/link";
import { ArrowLeft, RefreshCw, School } from "lucide-react";

export const metadata = {
  title: "Cancellation & Refund Policy | CampusCore ERP",
  description:
    "Transparent SaaS subscription cancellation and refund policy for Indian schools and colleges using CampusCore.",
};

export default function RefundPolicyPage() {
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
          <Link href="/terms" className="text-xs font-semibold text-red-600 hover:underline">
            Terms of Service →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <RefreshCw className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Cancellation &amp; Refund Policy</h1>
              <p className="text-xs text-slate-500">
                Operated by ABS Nexus Technologies · Indian Rupee (INR) SaaS Billing
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">1. 14-Day Satisfaction Guarantee</h2>
            <p>
              New schools and colleges onboarding onto a paid CampusCore subscription plan are eligible
              for a full 100% refund within 14 calendar days of initial payment if the platform does not
              meet your institutional requirements.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">2. Subscription Cancellation</h2>
            <p>
              You can cancel auto-renewal anytime from your School Admin Billing panel before the next
              billing cycle. Your portal remains active through the end of the paid period, and all
              student/financial data can be exported in Excel/CSV format prior to closure.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">3. Parent Fee Payments</h2>
            <p>
              Tuition and school fee payments made by parents via Razorpay/UPI inside a school&apos;s
              subdomain are settled directly to the respective school&apos;s merchant account and are governed
              by that institution&apos;s fee refund rules.
            </p>
          </section>

          <div className="border-t border-slate-100 pt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <School className="h-4 w-4 text-red-600" /> CampusCore by ABS Nexus Technologies
            </span>
            <Link href="/privacy" className="text-red-600 hover:underline font-semibold">
              View Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
