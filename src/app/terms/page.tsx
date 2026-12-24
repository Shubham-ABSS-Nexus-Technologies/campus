import Link from "next/link";
import { FileText, ShieldAlert, Scale, CreditCard, Database, Server } from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";

export const metadata = {
  title: "Terms of Service | CampusCore ERP by ABS Nexus Technologies",
  description:
    "Master SaaS Terms of Service governing institutional subscriptions, white-label subdomains, data ownership, billing, and SLA for CampusCore ERP.",
};

const TOC: LegalTocItem[] = [
  { id: "acceptance", label: "1. Agreement & Institutional Authority" },
  { id: "license", label: "2. SaaS License & White-Label Subdomains" },
  { id: "ownership", label: "3. 100% Institutional Data Ownership" },
  { id: "acceptable-use", label: "4. Acceptable Use & RBAC Security" },
  { id: "payments-gateway", label: "5. Parent Fee Settlements & Third-Party Gateways" },
  { id: "billing", label: "6. Subscription Fees, GST & Non-Payment" },
  { id: "sla", label: "7. Service Availability, Backups & Support" },
  { id: "liability", label: "8. Limitation of Liability & Governing Law" },
];

export default function TermsPage() {
  return (
    <LegalDocumentLayout
      badge="Master SaaS Agreement"
      title="Terms of Service"
      subtitle="Clear institutional terms governing CampusCore subscriptions, white-label portals, financial modules, and cloud operations across India."
      effectiveDate="December 2026"
      toc={TOC}
      nextDoc={{
        href: "/refund-policy",
        label: "Cancellation & Refund Policy",
        desc: "View our 14-day risk-free refund window, renewal cancellation terms, and parent fee settlement rules.",
      }}
    >
      <section id="acceptance" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileText className="h-5 w-5 text-red-600 shrink-0" />
          1. Agreement &amp; Institutional Authority
        </h2>
        <p>
          These Terms of Service (&ldquo;Terms&rdquo;) constitute a legally binding agreement between{" "}
          <strong>ABS Nexus Technologies</strong> (&ldquo;Provider&rdquo;) and the subscribing school, college, or educational trust (&ldquo;Institution&rdquo; or &ldquo;Customer&rdquo;). By provisioning a tenant portal, activating a subscription plan, or accessing any CampusCore subdomain, the signatory confirms legal authority to bind the Institution.
        </p>
      </section>

      <section id="license" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Server className="h-5 w-5 text-red-600 shrink-0" />
          2. SaaS License &amp; White-Label Subdomains
        </h2>
        <p>
          Subject to timely payment of applicable subscription fees, we grant the Institution a non-exclusive, non-transferable, revocable right to use the CampusCore cloud ERP platform up to the active student seat tier selected (<code>Starter</code>, <code>Growth</code>, or <code>Enterprise / Multi-Branch</code>).
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Each Institution receives an isolated tenant subdomain (<code>yourschool.campuscore.website</code>) and optional custom domain CNAME mapping (<code>erp.yourschool.in</code>) on eligible plans.
          </li>
          <li>
            Subdomain names remain the property of ABS Nexus Technologies as part of the hosted service routing infrastructure; however, your school logos, emblems, and branding assets remain 100% yours.
          </li>
        </ul>
      </section>

      <section id="ownership" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Database className="h-5 w-5 text-red-600 shrink-0" />
          3. 100% Institutional Data Ownership
        </h2>
        <p>
          The Institution retains complete ownership and intellectual property rights over all student profiles, parent records, attendance registers, marksheets, certificates, fee ledgers, and uploaded documents (&ldquo;Tenant Data&rdquo;). ABS Nexus Technologies does not claim ownership over Tenant Data and provides self-service Excel/CSV export tools for zero vendor lock-in.
        </p>
      </section>

      <section id="acceptable-use" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldAlert className="h-5 w-5 text-red-600 shrink-0" />
          4. Acceptable Use &amp; Security Responsibilities
        </h2>
        <p>
          School Administrators are responsible for: (a) assigning accurate RBAC roles (Admin, Accountant, Teacher, Warden, Gatekeeper, Parent, Student); (b) maintaining credential confidentiality; and (c) verifying accuracy of bulk Excel imports and official TC/Bonafide issuances.
        </p>
        <p>
          Users must not attempt unauthorized cross-tenant access, probe security boundaries, upload malicious executables, automate bulk scraping, or disrupt service availability for other institutions.
        </p>
      </section>

      <section id="payments-gateway" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <CreditCard className="h-5 w-5 text-red-600 shrink-0" />
          5. Parent Fee Settlements &amp; Third-Party Gateways
        </h2>
        <p>
          CampusCore provides workflow software to generate fee invoices, apply concessions, and record online/offline receipts. Where an Institution enables online parent fee checkout via Razorpay or UPI, funds settle directly into the Institution&apos;s designated merchant account. ABS Nexus Technologies is not a bank, payment aggregator, or NBFC and assumes no responsibility for bank settlement timelines or gateway transaction fees.
        </p>
      </section>

      <section id="billing" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          6. Subscription Billing, GST &amp; Renewal Terms
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            All plan fees are denominated in Indian Rupees (INR) and subject to applicable Goods and Services Tax (GST), with formal GST tax invoices issued per billing cycle.
          </li>
          <li>
            If student enrollment exceeds a plan tier&apos;s limit, the Institution will be notified to upgrade to the corresponding tier on its next billing adjustment without abrupt mid-session disruption.
          </li>
          <li>
            Invoices overdue beyond 15 days after written reminder may result in temporary read-only restriction until settled, while preserving full admin data export capability.
          </li>
        </ul>
      </section>

      <section id="sla" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          7. Service Availability, Backups &amp; Support
        </h2>
        <p>
          We maintain automated daily database backups and target <strong>99.9% platform availability</strong> excluding scheduled off-peak maintenance windows and third-party internet/cloud provider outages beyond our reasonable control.
        </p>
      </section>

      <section id="liability" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Scale className="h-5 w-5 text-red-600 shrink-0" />
          8. Limitation of Liability &amp; Governing Law
        </h2>
        <p>
          To the maximum extent permitted under Indian law, ABS Nexus Technologies&apos; aggregate liability arising out of or relating to these Terms shall not exceed the total SaaS subscription fees actually paid by the Institution during the twelve (12) months preceding the claim. Neither party shall be liable for indirect, incidental, or consequential damages.
        </p>
        <p>
          These Terms are governed by the laws of <strong>India</strong>, and disputes shall be resolved amicably first before referral to competent courts / arbitration in India. See also our{" "}
          <Link href="/privacy" className="font-semibold text-red-600 hover:underline">Privacy Policy</Link> and{" "}
          <Link href="/refund-policy" className="font-semibold text-red-600 hover:underline">Refund Policy</Link>.
        </p>
      </section>
    </LegalDocumentLayout>
  );
}
