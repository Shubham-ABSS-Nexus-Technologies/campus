import Link from "next/link";
import { RefreshCw, ShieldCheck, Clock, CreditCard, Ban, Mail } from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";

export const metadata = {
  title: "Cancellation & Refund Policy | CampusCore ERP by ABS Nexus Technologies",
  description:
    "Clear 14-day SaaS money-back guarantee, subscription cancellation terms, and parent school fee refund policy for CampusCore.",
};

const TOC: LegalTocItem[] = [
  { id: "guarantee", label: "1. 14-Day Money-Back Guarantee" },
  { id: "how-to-claim", label: "2. How to Request a SaaS Refund" },
  { id: "cancellation", label: "3. Subscription Cancellation & Export" },
  { id: "exceptions", label: "4. Non-Refundable Windows & Add-Ons" },
  { id: "parent-fees", label: "5. Parent Tuition & School Fee Payments" },
];

export default function RefundPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Transparent Billing Promise"
      title="Cancellation & Refund Policy"
      subtitle="Fair, transparent refund and cancellation rules in Indian Rupees (INR) for subscribing schools, colleges, and educational trusts."
      effectiveDate="December 2026"
      toc={TOC}
      nextDoc={{
        href: "/delete-account",
        label: "Account & Data Deletion",
        desc: "Submit a verified account or student/parent data deletion request.",
      }}
    >
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 text-xs sm:text-sm text-emerald-950 leading-relaxed">
        <strong>14-Day Risk-Free Promise:</strong> Try CampusCore with your real clerks, teachers, and accountant. If your school is not satisfied within 14 calendar days of your initial paid plan activation, we refund 100% of your subscription fee.
      </div>

      <section id="guarantee" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-red-600 shrink-0" />
          1. 14-Day Satisfaction Guarantee (Initial Onboarding)
        </h2>
        <p>
          Every new institution activating a paid CampusCore subscription plan (<code>Starter</code>, <code>Growth</code>, or <code>Enterprise</code>) is covered by a <strong>14-calendar-day full money-back guarantee</strong> starting from the date of first paid invoice settlement.
        </p>
      </section>

      <section id="how-to-claim" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Clock className="h-5 w-5 text-red-600 shrink-0" />
          2. How to Request a SaaS Refund &amp; Timelines
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Send an email from the Institution&apos;s registered Principal, Trustee, or School Admin address to{" "}
            <strong>support@campuscore.website</strong> with subject <code>Refund Request — [School Name]</code>, including your subdomain and payment/invoice reference.
          </li>
          <li>
            Our billing desk confirms eligibility within <strong>3 business days</strong> and initiates reversal to the original UPI/card/bank transfer method.
          </li>
          <li>
            Approved refunds are typically credited by Razorpay / banking rails within <strong>5–7 business days</strong>.
          </li>
        </ul>
      </section>

      <section id="cancellation" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <RefreshCw className="h-5 w-5 text-red-600 shrink-0" />
          3. Subscription Cancellation &amp; Data Export
        </h2>
        <p>
          Institutions may cancel upcoming monthly or annual renewals anytime from <strong>School Admin → Billing</strong> or by emailing support at least 48 hours prior to the renewal date.
        </p>
        <p>
          Upon cancellation, your school portal stays active through the end of the already-paid billing term, and you can download full Excel/CSV exports of students, fees, marks, and daybooks at zero cost.
        </p>
      </section>

      <section id="exceptions" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Ban className="h-5 w-5 text-red-600 shrink-0" />
          4. Non-Refundable Cases
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Subscription renewals or subsequent billing periods after the initial 14-day onboarding guarantee window has elapsed (no partial mid-cycle refunds for unused days after 14 days, though renewals stop immediately on cancellation).
          </li>
          <li>
            Third-party domain purchases, SMS/WhatsApp DLT registration fees, or custom bespoke engineering integrations expressly scoped and delivered under a separate Statement of Work.
          </li>
        </ul>
      </section>

      <section id="parent-fees" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-red-600 shrink-0" />
          5. Parent Tuition &amp; School Fee Payments (Important Distinction)
        </h2>
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs sm:text-sm text-amber-950 leading-relaxed space-y-2">
          <p>
            <strong>Please Note for Parents &amp; Students:</strong> Tuition, exam, hostel, or bus fees paid via Razorpay/UPI inside a school&apos;s CampusCore portal settle directly to that respective School or College&apos;s bank account—not to ABS Nexus Technologies.
          </p>
          <p>
            For duplicate fee transactions, scholarship adjustments, or admission fee withdrawals, parents must contact their School Accountant or Principal directly. Refunds of school fees are governed exclusively by that institution&apos;s fee refund policy.
          </p>
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-2">
          <Mail className="h-3.5 w-3.5 text-red-600" />
          Billing support: <strong>support@campuscore.website</strong> · Also review our{" "}
          <Link href="/terms" className="text-red-600 hover:underline font-semibold">Terms of Service</Link>.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
