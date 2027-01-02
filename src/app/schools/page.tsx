import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bus,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileSpreadsheet,
  IndianRupee,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { ScrollReveal } from "@/components/marketing/MotionPrimitives";
import { buildPublicMetadata } from "@/lib/seo";
import {
  buildFaqPageJsonLd,
  buildWebPageJsonLd,
  serializeJsonLd,
} from "@/lib/seo/jsonld";

const SCHOOLS_TITLE = "CampusCore for CBSE & State Board Schools";
const SCHOOLS_DESCRIPTION =
  "School ERP for CBSE, ICSE, and State Board schools with admissions, attendance, fee daybook, UPI checkout, NEP report cards, and transport.";

export const metadata: Metadata = {
  ...buildPublicMetadata({
    title: SCHOOLS_TITLE,
    description: SCHOOLS_DESCRIPTION,
    path: "/schools",
  }),
  robots: { index: true, follow: true },
};

const SCHOOL_FEATURES = [
  {
    icon: Users,
    title: "Online Admissions Enquiry & Student Enrollment",
    desc: "Collect admission enquiries through a public school form and convert approved enquiries into student profiles and class sections.",
  },
  {
    icon: UserCheck,
    title: "Classroom Attendance, Timetables & Substitutions",
    desc: "Record daily class attendance with teacher substitution management, weekly timetable slots, syllabus tracking, homework, and parent leave requests.",
  },
  {
    icon: IndianRupee,
    title: "Fee Structures, Parent UPI Checkout & Daily Daybook",
    desc: "Configure class-wise fees, concessions, late fines, Cash/Cheque/UPI counter receipts, online Razorpay checkout, and Tally Prime XML voucher exports.",
  },
  {
    icon: FileCheck2,
    title: "CBSE 8-Point Grading & Printable NEP Report Cards",
    desc: "Enter exam marks in bulk with automatic CBSE grading, generate printable NEP 2020 report cards, and issue QR-verifiable TC, Bonafide, and Character certificates.",
  },
  {
    icon: Bus,
    title: "Bus Transport, Library, Hostel & Gatekeeper QR Passes",
    desc: "Manage school bus routes and driver rosters, ISBN library issues and fines, hostel room allocations, and parent-approved QR gate passes.",
  },
  {
    icon: FileSpreadsheet,
    title: "Excel Bulk Import (Up to 2,000 Rows) & Year Rollover",
    desc: "Download .xlsx templates for students, staff, fees, library, hostel, and transport, review failed rows, promote classes annually, and keep encrypted audit logs.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "Step 1",
    title: "Set Up Your School Portal & Roles",
    desc: "Activate your white-label subdomain (yourschool.campuscore.website) with your school logo, campus photo, board selection, academic years, classes, sections, and staff role presets.",
  },
  {
    step: "Step 2",
    title: "Import Records via Excel & Configure Fees",
    desc: "Upload student, staff, library, transport, and fee sheets using .xlsx templates (up to 2,000 rows per batch), and connect your school's own Razorpay merchant keys if using online parent payments.",
  },
  {
    step: "Step 3",
    title: "Run Daily Academics, Finance & Parent Access",
    desc: "Teachers mark attendance and enter marks, accountants reconcile the daily Daybook, gatekeepers scan QR gate passes, and parents pay fees or view report cards online.",
  },
];

const SCHOOL_FAQS = [
  {
    q: "Which school boards does CampusCore support?",
    a: "CampusCore supports CBSE, ICSE, State Board, IB, and Cambridge board selections in school configuration, and includes CBSE 8-point grading alongside printable NEP 2020 report cards.",
  },
  {
    q: "How do schools migrate existing student and fee data?",
    a: "School Admins can download .xlsx templates and import up to 2,000 rows per upload for students, staff, classes, fee records, library books, hostel rooms, and transport routes, with an error report for invalid rows.",
  },
  {
    q: "Where do online parent UPI and card fee payments settle?",
    a: "Online fee collections through Razorpay / UPI settle directly into the school's own connected payment gateway merchant and bank account, while counter Cash, Cheque, and UPI entries are recorded in the school's Accountant Daybook.",
  },
  {
    q: "Which staff and family roles get dedicated login portals?",
    a: "CampusCore provides role-scoped portals and permissions for School Admin, Accountant, Teacher, Student, Parent, Warden, and Gatekeeper.",
  },
  {
    q: "How is student and staff data isolated between schools?",
    a: "Every school runs on its own subdomain and tenant scope enforced by school_id across API routes and database queries, backed by AES-256-GCM field encryption, optional email OTP 2FA, and audit logs.",
  },
];

export default function SchoolsPage() {
  const webPageJsonLd = buildWebPageJsonLd({
    name: SCHOOLS_TITLE,
    description: SCHOOLS_DESCRIPTION,
    path: "/schools",
  });
  const faqJsonLd = buildFaqPageJsonLd(SCHOOL_FAQS);

  return (
    <MarketingShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(webPageJsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(faqJsonLd) }}
      />
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-slate-900 to-red-950 text-white py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1 text-xs font-semibold text-red-200">
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> For CBSE, ICSE &amp; State Board Schools
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              White-Label School ERP for Admissions, Fees, Attendance, Report Cards &amp; Campus Operations
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Manage your school on a dedicated subdomain with role-based portals for principals, accountants, teachers, parents, students, wardens, and gatekeepers.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/book-demo"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Request Free School Demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Contact Us for Pricing
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-3xl border border-white/15 bg-white/5 p-2 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/marketing/hero-campus.jpg"
                alt="School administrator using CampusCore ERP"
                width={800}
                height={480}
                className="h-64 sm:h-72 w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Confirmed School Features */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
              <BookOpen className="h-3.5 w-3.5" /> Built-In School Workflows
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
              Everything Your School Office, Teachers &amp; Parents Use Daily
            </h2>
          </ScrollReveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {SCHOOL_FEATURES.map((feat, idx) => {
              const Icon = feat.icon;
              return (
                <ScrollReveal key={feat.title} delayMs={(idx % 3) * 70}>
                  <div className="premium-card h-full rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-50 text-red-600">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-bold text-slate-900">{feat.title}</h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{feat.desc}</p>
                  </div>
                </ScrollReveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">How It Works</h2>
            <p className="text-sm text-slate-600">
              Three practical steps to move your school portal from spreadsheet lists to daily operation.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-slate-50 p-6 space-y-3"
              >
                <span className="inline-block rounded-full bg-red-600 px-3 py-1 text-xs font-bold text-white">
                  {item.step}
                </span>
                <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-16 bg-slate-50 border-t border-slate-200">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-8">
          <h2 className="text-2xl sm:text-3xl font-bold text-center text-slate-900">
            School ERP Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-xs">
            {SCHOOL_FAQS.map((faq) => (
              <details key={faq.q} className="group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-semibold text-slate-900">
                  <span>{faq.q}</span>
                  <ChevronDown className="h-4 w-4 shrink-0 text-slate-500 transition-transform group-open:rotate-180 group-open:text-red-600" />
                </summary>
                <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">{faq.a}</p>
              </details>
            ))}
          </div>

          <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-red-950 p-8 sm:p-10 text-center text-white space-y-4 border border-white/10">
            <div className="flex flex-wrap justify-center gap-5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Isolated School Subdomain
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-sky-400" /> Contact Us for Pricing
              </span>
            </div>
            <h3 className="text-2xl font-bold">See CampusCore Configured for Your School</h3>
            <p className="text-sm text-slate-300 max-w-xl mx-auto">
              Book a guided walkthrough or visit our pricing page for institution-specific billing details.
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-1">
              <Link
                href="/book-demo"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Book Free Demo <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/pricing"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                Contact Us for Pricing
              </Link>
              <Link
                href="/colleges"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                For Colleges &amp; Institutes <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
