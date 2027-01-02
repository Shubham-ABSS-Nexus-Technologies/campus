import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  Clock,
  CreditCard,
  FileCheck,
  Mail,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";

export const metadata = {
  title: "Cancellation & Refund Policy | CampusCore ERP",
  description:
    "Clear 14-day SaaS money-back guarantee, refund eligibility matrix, subscription cancellation terms, and parent school fee settlement policy for CampusCore.",
};

const TOC: LegalTocItem[] = [
  { id: "guarantee", label: "1. 14-Day Risk-Free Money-Back Guarantee" },
  { id: "matrix", label: "2. Refund Eligibility Matrix" },
  { id: "how-to-claim", label: "3. How to Request a Refund & Timeline" },
  { id: "cancellation", label: "4. Subscription Cancellation & Data Export" },
  { id: "upgrades", label: "5. Mid-Session Upgrades & Seat Expansions" },
  { id: "duplicates", label: "6. Failed or Duplicate SaaS Payments" },
  { id: "exceptions", label: "7. Non-Refundable Items & Chargebacks" },
  { id: "parent-fees", label: "8. Parent Tuition & School Fee Payments" },
];

const REFUND_MATRIX = [
  {
    scenario: "New School Subscription within 14 Calendar Days",
    eligible: "100% Full Refund",
    timeline: "5–7 business days after approval",
    notes: "Applicable on first-time Starter, Growth, or Enterprise activation",
  },
  {
    scenario: "Duplicate / Accidental Double SaaS Payment",
    eligible: "100% Refund of Excess Charge",
    timeline: "3–5 business days after bank/gateway check",
    notes: "Automatic reconciliation upon sharing both transaction IDs",
  },
  {
    scenario: "Annual / Monthly Renewal Cancelled Before Renewal Date",
    eligible: "No Next-Cycle Charge",
    timeline: "Immediate renewal stop",
    notes: "Portal stays active till end of current paid period",
  },
  {
    scenario: "Mid-Cycle Cancellation After 14-Day Window",
    eligible: "Non-Refundable (Pro-rata not issued)",
    timeline: "Active until cycle expiry",
    notes: "Full Excel/CSV export remains available free of cost",
  },
  {
    scenario: "Custom Domains, Third-Party SMS/DLT Credits, or Bespoke Work",
    eligible: "Non-Refundable once provisioned",
    timeline: "N/A",
    notes: "Standard ₹0 setup & Excel migration are included free; third-party credits or custom domains cannot be reversed once provisioned",
  },
  {
    scenario: "Parent Paying School Tuition / Bus / Exam Fee",
    eligible: "Governed by School Policy",
    timeline: "Handled directly by School",
    notes: "Funds settle directly to the school's account, not CampusCore",
  },
];

export default function RefundPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Transparent Billing Promise"
      title="Cancellation & Refund Policy"
      subtitle="Fair, clear, and transparent subscription cancellation, refund eligibility, and parent fee settlement terms in Indian Rupees (INR) for schools, colleges, and trusts."
      effectiveDate="January 2027 (Version 2.2)"
      toc={TOC}
      nextDoc={{
        href: "/delete-account",
        label: "Account & Data Deletion",
        desc: "Submit a verified account or student/parent data deletion request.",
      }}
    >
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 text-xs sm:text-sm text-emerald-950 leading-relaxed">
        <strong>14-Day Risk-Free Promise:</strong> Test CampusCore with your real clerks, teachers, and accountant. If your school is not satisfied within 14 calendar days of your initial paid plan activation, we refund 100% of your SaaS subscription fee—plus hand over your data in Excel.
      </div>

      {/* 1 */}
      <section id="guarantee" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-red-600 shrink-0" />
          1. 14-Day Satisfaction Guarantee (Initial Onboarding)
        </h2>
        <p>
          Every new educational institution activating a paid CampusCore subscription plan (<code>Starter</code>, <code>Growth</code>, or <code>Enterprise / Multi-Branch</code>) for the first time is covered by a <strong>14-calendar-day full money-back guarantee</strong> starting from the date of initial paid invoice settlement.
        </p>
        <p>
          This window gives your Principal, Accountant, and Office Clerks sufficient time to verify white-label subdomain setup, Excel data migration, daily attendance, and fee receipt workflows in live campus conditions.
        </p>
      </section>

      {/* 2 */}
      <section id="matrix" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileCheck className="h-5 w-5 text-red-600 shrink-0" />
          2. Refund Eligibility Matrix
        </h2>
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[580px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="py-3 px-4 font-semibold">Billing Scenario</th>
                <th className="py-3 px-4 font-semibold">Refund / Cancellation Rule</th>
                <th className="py-3 px-4 font-semibold">Processing Window</th>
                <th className="py-3 px-4 font-semibold">Key Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {REFUND_MATRIX.map((row) => (
                <tr key={row.scenario}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{row.scenario}</td>
                  <td className="py-3 px-4 font-medium text-emerald-700">{row.eligible}</td>
                  <td className="py-3 px-4 text-slate-600">{row.timeline}</td>
                  <td className="py-3 px-4 text-slate-600">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 3 */}
      <section id="how-to-claim" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Clock className="h-5 w-5 text-red-600 shrink-0" />
          3. How to Request a SaaS Refund &amp; Settlement Timelines
        </h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            Send a refund request from the Institution&apos;s registered Principal, Trustee, or School Admin email to{" "}
            <a
              href="mailto:support@campuscore.website"
              className="text-red-600 hover:underline font-semibold"
            >
              support@campuscore.website
            </a>{" "}
            with the subject line <code>Refund Request — [School Name]</code>.
          </li>
          <li>
            Include your school subdomain (<code>yourschool.campuscore.website</code>), invoice or Razorpay payment ID, and brief reason for cancellation so we can improve.
          </li>
          <li>
            Our billing compliance team verifies eligibility within <strong>3 business days</strong> and triggers reversal strictly to the original payment source (UPI, Corporate Card, or NEFT/RTGS source account).
          </li>
          <li>
            Approved refunds typically reflect in your bank/card statement within <strong>5–7 business days</strong> depending on banking settlement cycles.
          </li>
        </ul>
      </section>

      {/* 4 */}
      <section id="cancellation" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <RefreshCw className="h-5 w-5 text-red-600 shrink-0" />
          4. Subscription Cancellation &amp; Zero-Lock-In Data Export
        </h2>
        <p>
          Institutions may cancel upcoming monthly or annual subscription renewals at any time directly from <strong>School Admin → Billing</strong> or by emailing support at least <strong>48 hours prior</strong> to the next scheduled renewal date.
        </p>
        <p>
          Upon cancellation, your white-label portal remains accessible until the final day of the already-paid billing term, followed by a 30-day export grace window so your staff can download complete student rosters, attendance logs, report cards, and Accountant Daybooks in Excel/CSV format at ₹0 exit cost.
        </p>
      </section>

      {/* 5 */}
      <section id="upgrades" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-red-600 shrink-0" />
          5. Plan Upgrades &amp; Mid-Session Student Seat Additions
        </h2>
        <p>
          When upgrading from <code>Starter</code> to <code>Growth</code> or <code>Enterprise</code> mid-cycle, unused credit from your active plan is adjusted pro-rata toward the upgraded tier. Because extra cloud capacity and features unlock immediately upon upgrade, upgrade differential payments are non-refundable once applied.
        </p>
      </section>

      {/* 6 */}
      <section id="duplicates" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          6. Failed or Duplicate SaaS Transactions
        </h2>
        <p>
          If an amount is debited from your school&apos;s bank account during a SaaS subscription payment due to network interruption without activating the invoice, payment gateways typically auto-refund within 5–7 working days. If the transaction settled twice, email both UTR/payment IDs to{" "}
          <a
            href="mailto:support@campuscore.website"
            className="text-red-600 hover:underline font-semibold"
          >
            support@campuscore.website
          </a>{" "}
          for priority refund of the duplicate charge.
        </p>
      </section>

      {/* 7 */}
      <section id="exceptions" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Ban className="h-5 w-5 text-red-600 shrink-0" />
          7. Non-Refundable Items &amp; Unresolved Chargebacks
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Subsequent monthly/annual renewal cycles after the initial 14-day onboarding satisfaction window (no partial mid-month or mid-year refunds once a renewal term begins, though future renewals stop immediately on cancellation).
          </li>
          <li>
            Standard white-label subdomain setup, bulk Excel data migration, and staff onboarding training are included at ₹0 under all active plans and do not reduce your 14-day SaaS fee refund. However, separately billed third-party or pass-through items—including custom domain registrations, third-party SMS/WhatsApp DLT sender setup or SMS credits, and custom bespoke API engineering delivered under a signed Statement of Work—are non-refundable once provisioned or consumed.
          </li>
          <li>
            We encourage schools to contact billing support prior to raising bank chargebacks so errors or cancellations can be resolved cleanly within 3 business days.
          </li>
        </ul>
      </section>

      {/* 8 */}
      <section id="parent-fees" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-red-600 shrink-0" />
          8. Parent Tuition &amp; School Fee Payments (Important Distinction)
        </h2>
        <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 sm:p-5 text-xs sm:text-sm text-amber-950 leading-relaxed space-y-2">
          <p>
            <strong>Notice for Parents, Guardians &amp; Students:</strong> Tuition, admission, exam, hostel, library fine, or transport fees paid online via Razorpay / UPI inside a school&apos;s subdomain (<code>yourschool.campuscore.website</code>) settle <strong>directly into that respective School or College&apos;s bank account</strong>—not to CampusCore.
          </p>
          <p>
            Therefore, any request for duplicate school fee refund, fee concession adjustment, transfer withdrawal refund, or security deposit return must be submitted directly to your <strong>School Accountant or Principal</strong> and is governed exclusively by that institution&apos;s own fee refund policy.
          </p>
        </div>
        <p className="text-xs text-slate-500 flex items-center gap-1.5 pt-2">
          <Mail className="h-3.5 w-3.5 text-red-600" />
          SaaS Billing Desk:{" "}
          <a
            href="mailto:support@campuscore.website"
            className="text-red-600 hover:underline font-semibold"
          >
            support@campuscore.website
          </a>{" "}
          · Also review our{" "}
          <Link href="/terms" className="text-red-600 hover:underline font-semibold">Terms of Service</Link> and{" "}
          <Link href="/privacy" className="text-red-600 hover:underline font-semibold">Privacy Policy</Link>.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
