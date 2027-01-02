import Link from "next/link";
import {
  Bell,
  Cookie,
  Database,
  FileCheck,
  Globe,
  Lock,
  ShieldCheck,
  Smartphone,
  UserCheck,
  Users,
} from "lucide-react";
import { LegalDocumentLayout, LegalTocItem } from "@/components/marketing/LegalDocumentLayout";

export const metadata = {
  title: "Privacy Policy | CampusCore ERP",
  description:
    "Comprehensive Privacy Policy & Data Protection Statement for CampusCore multi-tenant School & College ERP under India's DPDP Act 2023 and IT Act 2000.",
};

const TOC: LegalTocItem[] = [
  { id: "scope", label: "1. Scope, Applicability & Definitions" },
  { id: "fiduciary", label: "2. Data Fiduciary vs. Data Processor Role" },
  { id: "collection", label: "3. Categories of Personal Data Processed" },
  { id: "purpose", label: "4. Lawful Purpose & Operational Use" },
  { id: "children", label: "5. Student & Children's Data Protection" },
  { id: "permissions", label: "6. Web, Device & Mobile Permissions" },
  { id: "cookies", label: "7. Cookies & Session Authentication" },
  { id: "security", label: "8. Encryption, RBAC & Security Controls" },
  { id: "subprocessors", label: "9. Payment Processing & Sub-Processors" },
  { id: "retention", label: "10. Retention Schedule & Data Export" },
  { id: "rights", label: "11. Rights of Data Principals (DPDP Act)" },
  { id: "grievance", label: "12. Grievance Officer & Policy Changes" },
];

const RETENTION_SCHEDULE = [
  {
    category: "Student Profiles & Academic Records",
    examples: "Admission info, attendance, marksheets, report cards, TCs",
    retention: "Duration of enrollment + school-defined archival policy",
    deletion: "School Admin export or verified /delete-account workflow",
  },
  {
    category: "Fee Ledgers, Receipts & Daybook",
    examples: "Fee invoices, concessions, Razorpay refs, counter receipts",
    retention: "Minimum 8 financial years (Indian statutory tax/audit rules)",
    deletion: "Retained in audit-safe archival form if legally required",
  },
  {
    category: "Staff HR, Leaves & Payroll",
    examples: "Staff attendance, salary structures, payslips, leave logs",
    retention: "Active employment + statutory labour/tax compliance period",
    deletion: "School Admin archival or institution termination cleanup",
  },
  {
    category: "Campus Safety & Gate Logs",
    examples: "Hostel gate passes, gatekeeper check-out/in, bus routes",
    retention: "Academic session + safety audit window",
    deletion: "Auto-purged or exported on institutional request",
  },
  {
    category: "Security & Authentication Audit Logs",
    examples: "Login timestamps, IP rate-limit metadata, admin audit trail",
    retention: "Up to 24 months for fraud prevention & compliance",
    deletion: "Automatically rotated after expiry window",
  },
];

const SUBPROCESSORS = [
  {
    service: "Primary Cloud & PostgreSQL Infrastructure",
    purpose: "Isolated multi-tenant database storage, SSL routing & daily encrypted backups",
    safeguard: "HTTPS/TLS, firewall isolation & encrypted snapshot storage",
  },
  {
    service: "Payment Gateway Infrastructure (Razorpay)",
    purpose: "Parent online tuition fee checkout & institutional SaaS billing",
    safeguard: "PCI-DSS Level 1 compliant; CampusCore never stores card/CVV/UPI PIN",
  },
  {
    service: "Transactional Email Delivery (Resend)",
    purpose: "Password resets, absent alerts, fee receipts & support confirmations",
    safeguard: "TLS-encrypted delivery with strict minimal payload content",
  },
  {
    service: "Cloud Object Storage (S3 / Cloudflare R2)",
    purpose: "School logos, campus login banners, homework PDFs & study materials",
    safeguard: "Tenant-prefixed keys (<schoolId>/) & signed/validated file uploads",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalDocumentLayout
      badge="Privacy & DPDP Compliance"
      title="CampusCore Privacy Policy"
      subtitle="Comprehensive disclosure of how CampusCore collects, isolates, encrypts, processes, and safeguards student, parent, teacher, and institutional records across campuscore.website, white-label school subdomains, custom domains, and companion mobile workflows."
      effectiveDate="December 2026 (Version 2.1)"
      toc={TOC}
      nextDoc={{
        href: "/terms",
        label: "Terms of Service",
        desc: "Read institutional licensing, subdomain branding, uptime SLA, and governing law terms.",
      }}
    >
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 sm:p-5 text-xs sm:text-sm text-emerald-950 leading-relaxed space-y-1.5">
        <p>
          <strong>Zero Commercial Monetization Guarantee:</strong> CampusCore does <strong>not</strong> sell, rent, lease, or trade student, parent, or staff personal data. There are zero third-party behavioral advertising trackers, zero targeted ads inside student or parent portals, and strict <code>schoolId</code> isolation between every institution.
        </p>
      </div>

      {/* 1 */}
      <section id="scope" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-red-600 shrink-0" />
          1. Scope, Applicability &amp; Definitions
        </h2>
        <p>
          This Privacy Policy explains how <strong>CampusCore</strong> (&ldquo;Platform&rdquo;, &ldquo;we&rdquo;, &ldquo;our&rdquo;, or &ldquo;us&rdquo;) handles personal and institutional information when schools, colleges, educational trusts, principals, teachers, accountants, hostel wardens, gatekeepers, parents, students, and website visitors access:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Our public marketing site, demo sandbox, helpdesk, status, and campus network portals (<code>campuscore.website</code>, <code>demo.campuscore.website</code>, <code>support.campuscore.website</code>);
          </li>
          <li>
            Institution-specific white-label ERP workspaces (<code>yourschool.campuscore.website</code> or custom mapped domains such as <code>erp.yourschool.in</code>); and
          </li>
          <li>
            Companion mobile web/app interfaces, digital ID verification pages, and QR gate pass scanners connected to the CampusCore backend.
          </li>
        </ul>
      </section>

      {/* 2 */}
      <section id="fiduciary" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Database className="h-5 w-5 text-red-600 shrink-0" />
          2. Data Fiduciary vs. Data Processor Role &amp; Multi-Tenant Isolation
        </h2>
        <p>
          In strict alignment with India&apos;s <strong>Digital Personal Data Protection (DPDP) Act, 2023</strong> and the <strong>Information Technology Act, 2000</strong> (including the Reasonable Security Practices and Procedures Rules):
        </p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>The School / College as Data Fiduciary:</strong> Each subscribing school, college, or educational trust acts as the <em>Data Fiduciary</em>. The Institution decides which student, parent, and staff records are uploaded, maintains lawful admission/employment consent, manages user roles, and sets retention policies.
          </li>
          <li>
            <strong>CampusCore as Data Processor:</strong> CampusCore acts strictly as a <em>Data Processor</em> processing institutional data solely to deliver requested ERP workflows. We never access, alter, or disclose tenant records except for technical support requested by an authorized School Admin or as required by applicable Indian law.
          </li>
          <li>
            <strong>Strict Logical Tenant Isolation:</strong> Every institution is assigned an immutable <code>schoolId</code>. All Prisma ORM queries, API authorization checks, uploaded storage keys, and session tokens enforce <code>schoolId</code> isolation so one school can never view or query another school&apos;s records.
          </li>
        </ul>
      </section>

      {/* 3 */}
      <section id="collection" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Users className="h-5 w-5 text-red-600 shrink-0" />
          3. Categories of Personal Data Processed
        </h2>
        <p>Depending on the modules enabled by your institution, CampusCore processes the following categories of data:</p>
        <ul className="list-disc pl-5 space-y-2">
          <li>
            <strong>Student Identity &amp; Academic Profiles:</strong> Full name, photograph (if uploaded), admission/ERP ID, roll number, class/section/semester, date of birth, guardian linkage, daily attendance status, weekly timetable, homework submissions, CBT/MCQ quiz attempts, exam marks, grades/SGPA, NEP 2020 holistic cards, Transfer/Bonafide/Character certificates, and optional APAAR/ABC IDs provided by the school.
          </li>
          <li>
            <strong>Parent &amp; Guardian Records:</strong> Parent/guardian name, relationship, registered email address, mobile number, fee invoice and payment history, direct teacher messages, and Parent-Teacher Meeting (PTM) slot bookings.
          </li>
          <li>
            <strong>Staff, Faculty &amp; Operational Personnel Data:</strong> Teacher, Accountant, Warden, Librarian, Receptionist, Driver, Nurse, and Gatekeeper profiles, department/subject assignments, attendance, leave applications, and payroll structures (gross/net pay, bank account number, IFSC code where payroll is used).
          </li>
          <li>
            <strong>Campus Logistics, Hostel, Library &amp; Health Logs:</strong> Book borrow/return history and overdue fines; bus route, vehicle and stop assignments; hostel room occupancy and student gate pass/outpass approvals with Gatekeeper exit/return timestamps; and optional infirmary/first-aid visit notes recorded by the school nurse.
          </li>
          <li>
            <strong>Public Inquiries &amp; Sandbox Leads:</strong> Contact details voluntarily submitted on demo booking, support ticket, career application, or public school admission enquiry forms.
          </li>
          <li>
            <strong>Technical &amp; Security Telemetry:</strong> Request timestamps, IP addresses (used transiently for sliding-window rate limiting and brute-force defense), browser metadata, and immutable audit trail entries.
          </li>
        </ul>
      </section>

      {/* 4 */}
      <section id="purpose" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          4. Lawful Purpose &amp; Operational Use of Data
        </h2>
        <p>Personal data is processed strictly for legitimate educational, administrative, safety, and statutory purposes:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Authenticating users into their dedicated role portal (Admin, Teacher, Student, Parent, Accountant, Warden, Gatekeeper, etc.);</li>
          <li>Recording daily class attendance and sending timely absentee notifications to parents;</li>
          <li>Publishing timetables, study materials, homework, online quizzes, and verifiable report cards/certificates;</li>
          <li>Issuing fee invoices, applying approved scholarships/concessions, generating receipts, and reconciling Accountant Daybooks;</li>
          <li>Verifying student gate passes and digital ID cards at campus entry/exit gates; and</li>
          <li>Maintaining immutable audit logs, preventing unauthorized access, and meeting legal/tax accounting requirements.</li>
        </ul>
      </section>

      {/* 5 */}
      <section id="children" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <UserCheck className="h-5 w-5 text-red-600 shrink-0" />
          5. Student &amp; Children&apos;s Data Protection (DPDP Section 9 Alignment)
        </h2>
        <p>
          CampusCore treats the privacy of minors and school students with heightened protection:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Students cannot publicly self-register into live school workspaces; accounts are provisioned solely by authorized School Administrators upon admission and parental/guardian consent collected by the school.
          </li>
          <li>
            We strictly prohibit behavioral tracking, cross-site retargeting, commercial profiling, or sale of student data to third parties or advertisers.
          </li>
          <li>
            Public QR verification pages (<code>/verify/id/[userId]</code> and <code>/verify/certificate/[certificateNumber]</code>) expose only minimal verification status and masked identity indicators necessary to confirm authenticity without leaking full personal contact records.
          </li>
        </ul>
      </section>

      {/* 6 */}
      <section id="permissions" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Smartphone className="h-5 w-5 text-red-600 shrink-0" />
          6. Web, Device &amp; Companion Mobile App Permissions
        </h2>
        <p>
          When accessed via mobile browser or companion app, optional device capabilities are requested only just-in-time for specific user actions:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Camera Access (Optional):</strong> Used solely when a Gatekeeper scans a Student ID / Gate Pass QR code, or when staff/students capture a document/photo upload. Never accessed in the background.
          </li>
          <li>
            <strong>File / Storage Picker (Optional):</strong> Accessed only when uploading school logos, bulk Excel import sheets, homework submissions, or study PDFs.
          </li>
          <li>
            <strong>Notifications (Optional):</strong> Used strictly for institutional circulars, attendance alerts, fee reminders, and gate pass approvals.
          </li>
        </ul>
      </section>

      {/* 7 */}
      <section id="cookies" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Cookie className="h-5 w-5 text-red-600 shrink-0" />
          7. Cookies &amp; Session Authentication Policy
        </h2>
        <p>
          CampusCore uses strictly necessary first-party functional cookies—we do <strong>not</strong> deploy third-party ad-tech cookies:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Authenticated Session Cookie:</strong> Signed, <code>HttpOnly</code>, <code>SameSite=Lax</code>, and <code>Secure</code> (over HTTPS) cookie scoped strictly to the active host/subdomain so users stay safely logged in without exposing tokens to client-side JavaScript.
          </li>
          <li>
            <strong>Sandbox Unlock Cookie (<code>cc_demo_unlocked</code>):</strong> Used strictly on <code>demo.campuscore.website</code> for 24-hour interactive demo access after passcode verification.
          </li>
          <li>
            <strong>Bot &amp; Fraud Protection:</strong> Cloudflare Turnstile checks may execute on public authentication/lead forms to block automated credential stuffing.
          </li>
        </ul>
      </section>

      {/* 8 */}
      <section id="security" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Lock className="h-5 w-5 text-red-600 shrink-0" />
          8. Encryption, RBAC &amp; Technical Security Safeguards
        </h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Encryption in Transit &amp; at Rest:</strong> All web and API requests run over TLS/HTTPS. Passwords are hashed using salted one-way cryptography (PBKDF2/SHA-256), and sensitive fields such as payroll/bank account fields or statutory IDs utilize <strong>AES-256-GCM</strong> encryption at rest.
          </li>
          <li>
            <strong>Two-Factor Authentication (2FA):</strong> Any staff, admin, or user can enable Email OTP 2-Factor Verification from Security Settings.
          </li>
          <li>
            <strong>Role-Based Access Control (RBAC):</strong> Strict server-side authorization enforces role boundaries—e.g., Teachers cannot access school fee ledgers or staff payroll, Gatekeepers only verify gate passes, and Parents view only their linked child&apos;s records.
          </li>
          <li>
            <strong>Rate Limiting &amp; Immutable Audit Logs:</strong> Sensitive endpoints (login, password reset, support, uploads) apply sliding-window rate limits, and critical financial/academic/gate mutations are logged to tenant-scoped <code>audit_logs</code>.
          </li>
        </ul>
      </section>

      {/* 9 */}
      <section id="subprocessors" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <FileCheck className="h-5 w-5 text-red-600 shrink-0" />
          9. Payment Processing &amp; Authorized Sub-Processors
        </h2>
        <p>
          CampusCore relies on vetted enterprise infrastructure partners to deliver reliable cloud ERP operations:
        </p>
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[560px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th className="py-3 px-4 font-semibold">Infrastructure / Partner</th>
                <th className="py-3 px-4 font-semibold">Operational Purpose</th>
                <th className="py-3 px-4 font-semibold">Data Protection Safeguard</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {SUBPROCESSORS.map((row) => (
                <tr key={row.service}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{row.service}</td>
                  <td className="py-3 px-4 text-slate-600">{row.purpose}</td>
                  <td className="py-3 px-4 text-slate-600">{row.safeguard}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 10 */}
      <section id="retention" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900">
          10. Data Retention Schedule &amp; Institutional Export
        </h2>
        <p>
          Institutions retain full sovereignty to export student rosters, attendance logs, marksheets, and Accountant Daybooks in Excel/CSV format at any time. Retention timelines vary by record category:
        </p>
        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[560px] text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 text-slate-800">
                <th className="py-3 px-4 font-semibold">Record Category</th>
                <th className="py-3 px-4 font-semibold">Examples</th>
                <th className="py-3 px-4 font-semibold">Retention Window</th>
                <th className="py-3 px-4 font-semibold">Export / Erasure</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {RETENTION_SCHEDULE.map((row) => (
                <tr key={row.category}>
                  <td className="py-3 px-4 font-semibold text-slate-900">{row.category}</td>
                  <td className="py-3 px-4 text-slate-600">{row.examples}</td>
                  <td className="py-3 px-4 text-slate-600">{row.retention}</td>
                  <td className="py-3 px-4 text-slate-600">{row.deletion}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 11 */}
      <section id="rights" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Globe className="h-5 w-5 text-red-600 shrink-0" />
          11. Rights of Data Principals (DPDP Act, 2023)
        </h2>
        <p>Parents, students, and staff within a subscribing school have the following rights, exercisable via their School Administrator or our Compliance Desk:</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Right to Access Information:</strong> Obtain confirmation of personal records processed in your school portal (viewable directly via Student/Parent/Staff profiles and Report Cards).
          </li>
          <li>
            <strong>Right to Correction &amp; Updating:</strong> Request correction of inaccurate names, phone numbers, parent contacts, or academic details through your School Admin.
          </li>
          <li>
            <strong>Right to Erasure:</strong> Request account deactivation or deletion via your school or our{" "}
            <Link href="/delete-account" className="font-semibold text-red-600 hover:underline">
              Account &amp; Data Deletion Portal
            </Link>{" "}
            (subject to statutory academic/tax retention laws).
          </li>
          <li>
            <strong>Right of Grievance Redressal:</strong> Escalate unresolved privacy or security concerns directly to our Grievance Officer below.
          </li>
        </ul>
      </section>

      {/* 12 */}
      <section id="grievance" className="scroll-mt-24 space-y-3 text-sm text-slate-700 leading-relaxed border-t border-slate-100 pt-6">
        <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
          <Bell className="h-5 w-5 text-red-600 shrink-0" />
          12. Grievance Officer, Breach Notification &amp; Updates
        </h2>
        <p>
          If a confirmed security incident affects tenant personal data, CampusCore will promptly notify affected School Administrators without undue delay along with remediation details. We may update this Privacy Policy periodically to reflect regulatory updates or new ERP capabilities; material changes will be reflected by an updated version date above.
        </p>
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-xs space-y-1.5">
          <p><strong>Grievance &amp; Data Protection Desk:</strong> CampusCore Compliance Desk</p>
          <p>
            <strong>Official Email:</strong>{" "}
            <a
              href="mailto:support@campuscore.website"
              className="text-red-600 hover:underline font-semibold"
            >
              support@campuscore.website
            </a>
          </p>
          <p><strong>Support Portal:</strong>{" "}
            <Link href="/delete-account" className="text-red-600 hover:underline font-semibold">
              Account &amp; Data Deletion Request Form
            </Link>
          </p>
          <p><strong>Response SLA:</strong> Acknowledgement within 48 hours; formal resolution within 15 business days.</p>
        </div>
      </section>
    </LegalDocumentLayout>
  );
}
