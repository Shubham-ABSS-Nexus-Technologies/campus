import Link from "next/link";
import { ShieldCheck, Lock, School, ArrowLeft } from "lucide-react";

export const metadata = {
  title: "Privacy Policy | CampusCore K-12 ERP",
  description:
    "CampusCore student, parent, and school data privacy policy, encryption standards, and India DPDP Act compliance.",
};

export default function PrivacyPolicyPage() {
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
          <Link
            href="/delete-account"
            className="text-xs font-semibold text-red-600 hover:underline"
          >
            Account &amp; Data Deletion →
          </Link>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-xs space-y-6">
          <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-red-600 text-white">
              <School className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                CampusCore Privacy Policy
              </h1>
              <p className="text-xs text-slate-500">
                Effective Date: December 2026 · Applicable to Web &amp; CampusCore Android App
              </p>
            </div>
          </div>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-red-600" />
              1. Multi-Tenant School Data Isolation
            </h2>
            <p>
              CampusCore operates as a strict multi-tenant K-12 School ERP platform. Every
              participating school (&ldquo;Tenant&rdquo;) is assigned an isolated{" "}
              <code>schoolId</code> and dedicated subdomain (e.g.,{" "}
              <code>schoolname.campuscore.website</code>). Student, parent, teacher, fee, and
              academic records are strictly isolated per school and are never shared across
              schools.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">
              2. Information We Collect
            </h2>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                <strong>Identity &amp; Academic Records:</strong> Student name, admission/roll
                number, class/section, attendance logs, homework, exam marks, and NEP 2020
                holistic progress reports provided by your school.
              </li>
              <li>
                <strong>Parent &amp; Staff Contact Information:</strong> Name, email address,
                phone number, and role assignments used for authentication, absent alerts, and
                fee receipts.
              </li>
              <li>
                <strong>Device &amp; Optional Permissions:</strong> Push notification tokens
                (Android FCM/Expo), camera access only when scanning QR gate passes or proctored
                exams, and location access only for active school bus driver trip tracking.
              </li>
            </ul>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="h-4 w-4 text-red-600" />
              3. Encryption, Security &amp; Role-Based Access Control
            </h2>
            <p>
              All traffic is encrypted in transit via HTTPS/TLS. Passwords are stored using
              one-way PBKDF2-SHA256 cryptographic hashing, and sensitive records (such as staff
              compensation, medical/infirmary notes, and identity numbers) are encrypted at rest
              using AES-256-GCM. Access to every screen and API is governed by strict Role-Based
              and Permission-Based Access Control (RBAC/PBAC) with immutable audit logging.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">
              4. India DPDP Act 2023 Readiness &amp; Retention
            </h2>
            <p>
              CampusCore is designed in alignment with the Digital Personal Data Protection
              (DPDP) Act, 2023 (India). Your school acts as the Data Fiduciary for student and
              parent records. CampusCore does not sell student or parent data to advertisers or
              third-party brokers.
            </p>
          </section>

          <section className="space-y-2 text-sm text-slate-700 leading-relaxed">
            <h2 className="text-base font-bold text-slate-900">
              5. Account Deletion &amp; Contact
            </h2>
            <p>
              Parents, students, and staff may request correction or deletion of their account
              data through their school administrator or via our{" "}
              <Link href="/delete-account" className="font-semibold text-red-600 hover:underline">
                Account Deletion Request page
              </Link>
              . For privacy inquiries, contact{" "}
              <span className="font-semibold">support@campuscore.website</span>.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
