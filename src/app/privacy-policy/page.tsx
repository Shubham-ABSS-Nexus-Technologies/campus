import Link from "next/link";
import { ShieldCheck, Lock, Database, Users, FileCheck, Bell } from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";

export const metadata = {
  title: "Privacy Policy | CampusCore ERP by ABS Nexus Technologies",
  description:
    "Comprehensive student, parent, staff, and institutional data privacy policy for CampusCore ERP under India's DPDP Act 2023 and IT Act 2000.",
};

const TOC: LegalTocItem[] = [
  { id: "scope", label: "1. Scope & Operator Identity" },
  { id: "fiduciary", label: "2. School as Data Fiduciary & Tenant Isolation" },
  { id: "collection", label: "3. Information Processed on CampusCore" },
  { id: "children", label: "4. Student & Children's Data Protection" },
  { id: "security", label: "5. Encryption, RBAC & Security Controls" },
  { id: "payments", label: "6. Payment Gateway & Financial Metadata" },
  { id: "retention", label: "7. Retention, Export & Deletion Rights" },
  { id: "grievance", label: "8. Grievance Officer & Contact Details" },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Privacy & DPDP Compliance"
      title="CampusCore Privacy Policy"
      subtitle="How ABS Nexus Technologies protects student, parent, teacher, and institutional records across web portals (*.campuscore.website), custom domains, and companion mobile workflows."
      effectiveDate="December 2026"
      toc={TOC}
      nextDoc={{
        href: "/terms",
        label: "Terms of Service",
        desc: "Read institutional licensing, subdomain branding, uptime SLA, and governing law terms.",
      }}
    >
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 text-xs sm:text-sm text-emerald-950 leading-relaxed">
        <strong>Core Privacy Commitment:</strong> CampusCore does <strong>not</strong> sell, rent, or monetize student, parent, or school data. There are zero third-party ad trackers, zero student profiling for marketing, and strict <code>schoolId</code> isolation between every institution.
      </div>

      <section id="scope" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-red-600 shrink-0" />
          1. Scope &amp; Operator Identity
        </h2>
        <p>
          This Privacy Policy governs your access to and use of the <strong>CampusCore</strong> multi-tenant School &amp; College ERP software-as-a-service platform, including{" "}
          <code>campuscore.website</code>, institution-branded subdomains (<code>yourschool.campuscore.website</code>), custom mapped domains, demo sandboxes, and mobile applications operated by{" "}
          <strong>ABS Nexus Technologies</strong> (&ldquo;Company&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;).
        </p>
      </section>

      <section id="fiduciary" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Database className="h-5 w-5 text-red-600 shrink-0" />
          2. Data Fiduciary vs. Processor Role &amp; Tenant Isolation
        </h2>
        <p>
          Under India&apos;s <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong>:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Educational Institution as Data Fiduciary:</strong> Each subscribing school, college, or educational trust determines the lawful educational purpose, admissions consent, and retention rules for its students, parents, and staff.
          </li>
          <li>
            <strong>ABS Nexus Technologies as Data Processor:</strong> We process personal records strictly on the documented instructions of the subscribing institution. Every database query and session cookie is scoped by the tenant&apos;s unique <code>schoolId</code> so data from one institution is never accessible to another.
          </li>
        </ul>
      </section>

      <section id="collection" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Users className="h-5 w-5 text-red-600 shrink-0" />
          3. Information Processed on CampusCore
        </h2>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Student &amp; Academic Records:</strong> Full name, admission/ERP number, roll number, class/batch, attendance logs, timetable, homework submissions, CBT/MCQ quiz scores, exam marks, NEP 2020 progress cards, Transfer/Bonafide certificates, and optional APAAR/ABC academic IDs entered by the school.
          </li>
          <li>
            <strong>Parent, Guardian &amp; Staff Profiles:</strong> Parent contact details for absent alerts, fee receipts, and PTM booking; staff profiles, attendance, leave requests, and payroll details (salary structure, bank account/IFSC where enabled by the school).
          </li>
          <li>
            <strong>Campus Operations &amp; Safety Logs:</strong> Library book issues, hostel room allocations, student gate pass approvals and gatekeeper exit/return timestamps, transport bus routes, and infirmary/first-aid visit entries.
          </li>
          <li>
            <strong>Demo, Support &amp; Admissions Leads:</strong> Contact details voluntarily submitted on our public demo, support, or school admission enquiry forms.
          </li>
          <li>
            <strong>Security &amp; Audit Metadata:</strong> Session timestamps, IP addresses for sliding-window rate limiting and brute-force protection, and immutable audit trail entries.
          </li>
        </ul>
      </section>

      <section id="children" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          4. Student &amp; Children&apos;s Data Protection
        </h2>
        <p>
          Student accounts are provisioned solely by authorized School Administrators upon admission and verifiable parent/guardian consent obtained by the school. CampusCore prohibits behavioral advertising, third-party ad networks, and cross-institution tracking of minors.
        </p>
      </section>

      <section id="security" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Lock className="h-5 w-5 text-red-600 shrink-0" />
          5. Encryption, RBAC &amp; Security Safeguards
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Transport &amp; Credential Security:</strong> All traffic uses HTTPS/TLS encryption. Passwords are stored using salted one-way cryptographic hashing alongside optional Email OTP 2-Factor Authentication.
          </li>
          <li>
            <strong>Sensitive Field Encryption:</strong> Sensitive statutory identifiers and payroll fields are protected at rest with AES-256-GCM encryption.
          </li>
          <li>
            <strong>Role-Based Access Control (RBAC):</strong> Strict role boundaries ensure Teachers cannot access school financial ledgers or staff payroll, while Gatekeepers see only verified gate passes—never academic marks.
          </li>
          <li>
            <strong>HttpOnly Host-Locked Cookies:</strong> Authentication cookies are HttpOnly, SameSite=Lax, and host-scoped to prevent cross-subdomain session hijacking.
          </li>
        </ul>
      </section>

      <section id="payments" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileCheck className="h-5 w-5 text-red-600 shrink-0" />
          6. Payment Processing &amp; Sub-Processors
        </h2>
        <p>
          Online tuition fee payments and SaaS subscription checkouts are processed via PCI-DSS compliant payment infrastructure (such as <strong>Razorpay</strong>). CampusCore <strong>never stores</strong> raw debit/credit card numbers, CVV codes, or UPI PINs—only transaction IDs, order references, and payment statuses needed to issue verifiable receipts.
        </p>
        <p>
          Supporting infrastructure sub-processors (cloud PostgreSQL hosting, transactional email delivery via Resend, and S3-compatible object storage) operate under strict confidentiality and access controls.
        </p>
      </section>

      <section id="retention" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          7. Data Retention, Export &amp; Deletion Rights
        </h2>
        <p>
          Schools may export their complete student rosters, attendance logs, marksheets, and Accountant Daybooks in Excel/CSV format at any time. Upon verified subscription termination, tenant data is held in an exportable grace window before scheduled erasure, except where statutory tax, audit, or educational board regulations require retention.
        </p>
        <p>
          Parents, students, or staff wishing to request correction or deletion of an individual account may coordinate with their School Administrator or submit a verified request via our{" "}
          <Link href="/delete-account" className="font-semibold text-red-600 hover:underline">
            Account &amp; Data Deletion Portal
          </Link>.
        </p>
      </section>

      <section id="grievance" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Bell className="h-5 w-5 text-red-600 shrink-0" />
          8. Grievance Officer &amp; Policy Updates
        </h2>
        <p>
          In accordance with the Information Technology (Intermediary Guidelines and Digital Media Ethics Code) Rules and the DPDP Act, 2023, privacy grievances or data access requests may be addressed to:
        </p>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1">
          <p><strong>Grievance &amp; Data Protection Desk:</strong> ABS Nexus Technologies (CampusCore)</p>
          <p><strong>Email:</strong> support@campuscore.website</p>
          <p><strong>Response SLA:</strong> Initial acknowledgement within 48 hours; resolution within 15 business days.</p>
        </div>
      </section>
    </LegalDocumentLayout>
  );
}
