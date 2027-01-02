import Link from "next/link";
import {
  Ban,
  CheckCircle2,
  CreditCard,
  Database,
  FileText,
  Lock,
  Scale,
  Server,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";

export const metadata = {
  title: "Terms of Service | CampusCore ERP",
  description:
    "Master SaaS Terms of Service governing institutional subscriptions, white-label subdomains, data ownership, SLA, Razorpay settlements, and Indian law for CampusCore ERP.",
};

const TOC: LegalTocItem[] = [
  { id: "definitions", label: "1. Definitions & Scope" },
  { id: "acceptance", label: "2. Institutional Authority & Acceptance" },
  { id: "license", label: "3. SaaS License, Tiers & Subdomain Branding" },
  { id: "sandbox", label: "4. Trial & Interactive Sandbox Rules" },
  { id: "ownership", label: "5. 100% Tenant Data Ownership & Export" },
  { id: "acceptable-use", label: "6. Acceptable Use & RBAC Responsibilities" },
  { id: "payments-gateway", label: "7. Parent Fee Settlements & Payment Gateways" },
  { id: "billing", label: "8. Subscription Fees, GST & Upgrades" },
  { id: "sla", label: "9. Uptime SLA, Backups & Support" },
  { id: "confidentiality", label: "10. Confidentiality & Non-Disclosure" },
  { id: "ip", label: "11. Platform Intellectual Property" },
  { id: "termination", label: "12. Suspension, Termination & Exit Export" },
  { id: "liability", label: "13. Indemnification & Limitation of Liability" },
  { id: "governing-law", label: "14. Force Majeure, Arbitration & Governing Law" },
];

export default function TermsPage() {
  return (
    <LegalDocumentLayout
      badge="Master SaaS Agreement"
      title="Terms of Service"
      subtitle="Master institutional agreement governing CampusCore cloud ERP subscriptions, white-label school portals, financial workflows, service uptime, and Indian regulatory compliance."
      effectiveDate="January 2027 (Version 2.2)"
      toc={TOC}
      nextDoc={{
        href: "/refund-policy",
        label: "Cancellation & Refund Policy",
        desc: "View our 14-day risk-free refund window, renewal cancellation terms, and parent fee settlement rules.",
      }}
    >
      {/* 1 */}
      <section id="definitions" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileText className="h-5 w-5 text-red-600 shrink-0" />
          1. Definitions &amp; Scope
        </h2>
        <p>For the purposes of these Terms of Service (&ldquo;Terms&rdquo;):</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>&ldquo;CampusCore&rdquo; / &ldquo;Provider&rdquo;:</strong> Refers to the CampusCore multi-tenant School &amp; College ERP software platform and its operators.
          </li>
          <li>
            <strong>&ldquo;Institution&rdquo; / &ldquo;Customer&rdquo;:</strong> Refers to the subscribing school, college, coaching academy, university department, or educational society/trust.
          </li>
          <li>
            <strong>&ldquo;Authorized Users&rdquo;:</strong> Means principals, directors, school admins, teachers, accountants, hostel wardens, librarians, gatekeepers, transport drivers, parents, and students provisioned under the Institution&apos;s tenant workspace.
          </li>
          <li>
            <strong>&ldquo;Tenant Data&rdquo;:</strong> Means all electronic student records, staff files, marksheets, attendance registers, fee structures, receipts, uploaded branding logos, and academic materials stored by or on behalf of the Institution.
          </li>
        </ul>
      </section>

      {/* 2 */}
      <section id="acceptance" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          2. Institutional Authority &amp; Acceptance of Terms
        </h2>
        <p>
          By submitting an onboarding request, activating a subscription plan, uploading institutional records, or accessing any CampusCore portal (<code>campuscore.website</code> or <code>*.campuscore.website</code>), the individual acting for the Institution represents and warrants that they possess full legal authority (as Principal, Trustee, Director, or Authorized Signatory) to bind the Institution to these Terms, our{" "}
          <Link href="/privacy" className="font-semibold text-red-600 hover:underline">Privacy Policy</Link>, and our{" "}
          <Link href="/refund-policy" className="font-semibold text-red-600 hover:underline">Cancellation &amp; Refund Policy</Link>.
        </p>
      </section>

      {/* 3 */}
      <section id="license" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Server className="h-5 w-5 text-red-600 shrink-0" />
          3. SaaS License, Seat Tiers &amp; White-Label Subdomain Branding
        </h2>
        <p>
          Subject to active subscription and compliance with these Terms, CampusCore grants the Institution a non-exclusive, non-transferable, non-sublicensable cloud license to use the ERP platform for its internal educational and administrative operations up to the active student seat capacity of the subscribed plan (<code>Starter</code>, <code>Growth</code>, or <code>Enterprise / Multi-Branch</code>).
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Dedicated Subdomain:</strong> Each Institution receives a dedicated subdomain (<code>yourschool.campuscore.website</code>) displaying its school logo, campus login background photo, and brand theme colors.
          </li>
          <li>
            <strong>Custom Domain Mapping:</strong> Eligible plans may link a custom institutional domain (e.g., <code>erp.yourschool.in</code>) via CNAME DNS records managed by the Institution.
          </li>
          <li>
            <strong>Multi-Branch Isolation:</strong> Unless specifically subscribed under an Enterprise Multi-Branch agreement, a single subscription covers one distinct school campus / <code>schoolId</code>.
          </li>
        </ul>
      </section>

      {/* 4 */}
      <section id="sandbox" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          4. Trial Periods &amp; Interactive Sandbox (<code>demo.campuscore.website</code>)
        </h2>
        <p>
          Interactive sandboxes and trial workspaces are provided strictly for evaluation purposes using synthetic sample data. Do not upload confidential live student, Aadhaar, or real bank credentials into public demo sandboxes. CampusCore reserves the right to periodically reset sandbox data without notice.
        </p>
      </section>

      {/* 5 */}
      <section id="ownership" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Database className="h-5 w-5 text-red-600 shrink-0" />
          5. 100% Institutional Data Ownership &amp; Zero Lock-In
        </h2>
        <p>
          <strong>The Institution retains 100% ownership and all intellectual property rights in its Tenant Data.</strong> CampusCore claims zero ownership over student rosters, marksheets, financial ledgers, or uploaded school documents.
        </p>
        <p>
          Authorized School Administrators may export student lists, staff rosters, Accountant Daybooks, and campus backups in clean Excel/CSV/JSON formats at any time without exit penalties.
        </p>
      </section>

      {/* 6 */}
      <section id="acceptable-use" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
          6. Acceptable Use &amp; Customer Security Responsibilities
        </h2>
        <p>The Institution agrees to:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Maintain accurate Role-Based Access Control (RBAC) assignments and promptly deactivate accounts of departing staff or graduated students (or convert them to Alumni status);
          </li>
          <li>
            Safeguard School Admin, Accountant, and Super-privileged credentials and encourage Email OTP 2FA for finance/admin roles;
          </li>
          <li>
            Verify accuracy of bulk Excel/CSV uploads, generated fee structures, and official Transfer/Bonafide certificates prior to issuance; and
          </li>
          <li>
            Refrain from reverse-engineering the software, probing cross-tenant boundaries, bypassing rate limits/Turnstile verification, uploading malware, or sending unsolicited bulk spam via platform notification tools.
          </li>
        </ul>
      </section>

      {/* 7 */}
      <section id="payments-gateway" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-red-600 shrink-0" />
          7. Parent Fee Settlements &amp; Third-Party Payment Gateways
        </h2>
        <p>
          CampusCore provides invoicing, concession/scholarship workflows, counter daybook tracking, and technical checkout integrations (such as Razorpay / UPI).
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            All online parent/student fee payments (UPI, Cards, NetBanking) settle <strong>directly into the Institution&apos;s own verified payment gateway merchant account and linked bank account</strong> under the Institution&apos;s separate agreement with the payment gateway—never into CampusCore&apos;s bank account.
          </li>
          <li>
            CampusCore is a SaaS software provider—not a bank, payment aggregator, NBFC, or escrow agent—and charges ₹0 platform markup on parent fee transactions. CampusCore is not liable for gateway downtime, bank settlement delays, parent fee refunds, or merchant KYC compliance.
          </li>
        </ul>
      </section>

      {/* 8 */}
      <section id="billing" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          8. Subscription Fees, GST, Seat Metering &amp; Upgrades
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>INR Pricing &amp; Taxes:</strong> All SaaS fees are billed in Indian Rupees (INR) per selected plan and billing frequency (Monthly or Annual), exclusive of applicable Goods and Services Tax (GST). Official GST Tax Invoices are issued for institutional audits.
          </li>
          <li>
            <strong>Mid-Session Growth:</strong> If active student enrollment exceeds your current plan&apos;s seat cap during admissions season, CampusCore notifies the School Admin to upgrade smoothly on the next billing adjustment rather than abruptly disrupting live academic operations.
          </li>
          <li>
            <strong>14-Day Refund Guarantee &amp; Non-Refundable Items:</strong> Initial first-time paid SaaS plans are backed by a <strong>14-calendar-day 100% money-back guarantee</strong> (standard subdomain setup and Excel migration are included at ₹0). After the 14-day window, subscription renewals are non-refundable mid-cycle (future renewals stop immediately on cancellation). Any separately billed custom domain registrations, third-party SMS/WhatsApp DLT credits, or bespoke Statement-of-Work integrations are non-refundable once provisioned, as detailed in our{" "}
            <Link href="/refund-policy" className="font-semibold text-red-600 hover:underline">Cancellation &amp; Refund Policy</Link>.
          </li>
          <li>
            <strong>Overdue Invoices:</strong> Invoices remaining unpaid more than 15 calendar days after due date and written reminder may result in temporary read-only restriction until settled.
          </li>
        </ul>
      </section>

      {/* 9 */}
      <section id="sla" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CheckCircle2 className="h-5 w-5 text-red-600 shrink-0" />
          9. Service Availability (SLA), Daily Backups &amp; Support
        </h2>
        <p>
          CampusCore targets <strong>99.9% monthly cloud uptime</strong>, backed by automated daily encrypted PostgreSQL database backups and continuous health monitoring (<code>status.campuscore.website</code>). Planned upgrades are scheduled during off-peak night hours IST whenever feasible.
        </p>
      </section>

      {/* 10 */}
      <section id="confidentiality" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Lock className="h-5 w-5 text-red-600 shrink-0" />
          10. Confidentiality &amp; Non-Disclosure
        </h2>
        <p>
          Each party agrees to hold the other party&apos;s non-public business, pricing, technical architecture, API credentials, and Tenant Data in strict confidence, using at least reasonable care and disclosing only to personnel or bound sub-processors requiring access to perform under these Terms.
        </p>
      </section>

      {/* 11 */}
      <section id="ip" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          11. Platform Intellectual Property &amp; Feedback
        </h2>
        <p>
          All source code, UI layouts, database schemas, workflows, trademarks, and documentation comprising CampusCore remain the exclusive intellectual property of CampusCore. Any feature suggestions or usability feedback voluntarily shared by an Institution may be incorporated to improve the platform without royalty obligation.
        </p>
      </section>

      {/* 12 */}
      <section id="termination" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Ban className="h-5 w-5 text-red-600 shrink-0" />
          12. Suspension, Termination &amp; Post-Termination Data Export
        </h2>
        <p>
          Either party may terminate renewal prior to the next billing cycle in accordance with the{" "}
          <Link href="/refund-policy" className="font-semibold text-red-600 hover:underline">Refund &amp; Cancellation Policy</Link>. CampusCore may suspend an account immediately in the event of severe security abuse, illegal activity, or non-payment after grace notice.
        </p>
        <p>
          Following termination, the Institution is provided a <strong>30-day export grace window</strong> to download its complete Tenant Data in Excel/CSV format before scheduled deletion from active production servers.
        </p>
      </section>

      {/* 13 */}
      <section id="liability" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-red-600 shrink-0" />
          13. Indemnification &amp; Limitation of Liability
        </h2>
        <p>
          The Institution agrees to indemnify CampusCore against third-party claims arising from unlawful content uploaded by the Institution, unauthorized role access granted by its admins, or parent fee disputes governed by the Institution&apos;s own fee rules.
        </p>
        <p>
          To the maximum extent permitted under applicable Indian law, CampusCore&apos;s aggregate cumulative liability arising out of or relating to these Terms shall be capped at the total SaaS subscription fees actually paid by the Institution during the <strong>twelve (12) months</strong> immediately preceding the event giving rise to liability. Neither party shall be liable for indirect, incidental, punitive, or consequential damages.
        </p>
      </section>

      {/* 14 */}
      <section id="governing-law" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Scale className="h-5 w-5 text-red-600 shrink-0" />
          14. Force Majeure, Dispute Resolution &amp; Governing Law
        </h2>
        <p>
          Neither party is liable for delays caused by events beyond reasonable control (including natural disasters, telecom backbone outages, government directives, or upstream cloud infrastructure disruptions).
        </p>
        <p>
          These Terms are governed by and construed in accordance with the laws of <strong>India</strong>. Parties shall first attempt amicable resolution through written notice to{" "}
          <a
            href="mailto:support@campuscore.website"
            className="text-red-600 hover:underline font-semibold"
          >
            support@campuscore.website
          </a>{" "}
          within 30 days before invoking arbitration under the Arbitration and Conciliation Act, 1996, or approaching competent courts in India.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
