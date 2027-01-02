import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  FileSpreadsheet,
  FlaskConical,
  GraduationCap,
  IndianRupee,
  Laptop,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { MarketingShell } from "@/components/marketing/MarketingShell";
import { ScrollReveal } from "@/components/marketing/MotionPrimitives";
import { buildPublicMetadata } from "@/lib/seo";
import {
  buildFaqPageJsonLd,
  buildWebPageJsonLd,
  serializeJsonLd,
} from "@/lib/seo/jsonld";

const COLLEGES_TITLE = "CampusCore for Colleges & Institutes";
const COLLEGES_DESCRIPTION =
  "College ERP for private institutes and colleges with SGPA transcripts, online exams, lab slots, placement drives, hostel, fees, and Excel import.";

export const metadata: Metadata = {
  ...buildPublicMetadata({
    title: COLLEGES_TITLE,
    description: COLLEGES_DESCRIPTION,
    path: "/colleges",
  }),
  robots: { index: true, follow: true },
};

const COLLEGE_FEATURES = [
  {
    icon: GraduationCap,
    title: "Credit-Weighted SGPA / CGPA Transcripts & Attendance",
    desc: "Generate 10-point credit-weighted semester grade transcripts alongside subject and classroom attendance tracking.",
  },
  {
    icon: Laptop,
    title: "Online MCQ Exams, Study Materials & Faculty AI Tools",
    desc: "Conduct timed online quizzes with automatic grading, share subject syllabus notes, and assist faculty with circular and question generation tools.",
  },
  {
    icon: Briefcase,
    title: "Placements (TPO) Drives & Student Career Portal",
    desc: "Manage placement drives, track student eligibility and applications through the TPO workspace, and maintain a graduate alumni directory.",
  },
  {
    icon: FlaskConical,
    title: "Lab Equipment, Practical Slots & ISBN Library",
    desc: "Track Physics, Chemistry, Biology, and Computer lab equipment maintenance, book clash-free practical slots, and manage library circulation with overdue fines.",
  },
  {
    icon: Building2,
    title: "Hostel Bed Allocation & QR Gate Pass Security",
    desc: "Allocate hostel blocks, rooms, and beds, approve student hostel outpasses, and verify exit and return timestamps at the campus gate.",
  },
  {
    icon: IndianRupee,
    title: "Semester Fee Billing, Staff Payroll & Tally XML Export",
    desc: "Issue scheduled fee invoices, collect online UPI/Card payments directly to your institute's gateway, run staff payroll with printable payslips, and export Tally XML vouchers.",
  },
];

const HOW_IT_WORKS = [
  {
    step: "Step 1",
    title: "Provision Your Institute Subdomain & Departments",
    desc: "Configure your branded college portal with academic terms, classes or batches, subjects, lab assets, hostel blocks, and staff role permissions.",
  },
  {
    step: "Step 2",
    title: "Bulk Import Student & Staff Data via Excel",
    desc: "Upload up to 2,000 rows per .xlsx spreadsheet batch for students, faculty, fees, library catalog, and hostel rooms, and connect your institute's Razorpay credentials.",
  },
  {
    step: "Step 3",
    title: "Run Academics, Placements, Hostel & Finance",
    desc: "Faculty conduct quizzes and practical bookings, TPO teams post placement drives, accountants manage fee collections and payroll, and students access transcripts and QR IDs.",
  },
];

const COLLEGE_FAQS = [
  {
    q: "Does CampusCore support college transcripts and SGPA calculation?",
    a: "Yes. For college-mode tenants, student portals include credit-weighted 10-point SGPA / CGPA printable academic transcripts alongside exam marksheets.",
  },
  {
    q: "Are placement drives and lab schedules built into the college portal?",
    a: "Yes. Dedicated modules allow TPO staff to manage placement drives and student applications, while faculty and lab staff manage lab equipment and clash-free practical slots.",
  },
  {
    q: "Can students take online quizzes and access study materials?",
    a: "Yes. Teachers and faculty can publish study materials, grade homework assignments, and conduct timed online MCQ exams with automated scoring.",
  },
  {
    q: "How do fee payments and accounting exports work for institutes?",
    a: "Accounts teams can configure scheduled fee invoices, concessions, counter Cash/Cheque/UPI receipts in the Daybook, direct Razorpay online payments, staff payroll slips, and Tally Prime XML exports.",
  },
  {
    q: "Can residential colleges manage hostel rooms and gate passes?",
    a: "Yes. Wardens allocate hostel blocks, rooms, and beds and approve outpass requests, while gatekeepers verify GP-prefixed QR passes with exit and return timestamps.",
  },
];

export default function CollegesPage() {
  const webPageJsonLd = buildWebPageJsonLd({
    name: COLLEGES_TITLE,
    description: COLLEGES_DESCRIPTION,
    path: "/colleges",
  });
  const faqJsonLd = buildFaqPageJsonLd(COLLEGE_FAQS);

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
              <Sparkles className="h-3.5 w-3.5 text-red-400" /> For Private Institutes &amp; Colleges
            </span>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Institute &amp; College ERP for Academics, Online Exams, Placements, Labs, Hostel &amp; Fees
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Run your college portal on a dedicated subdomain with role-scoped workspaces for administration, accounts, faculty, TPO, wardens, gatekeepers, students, and parents.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href="/book-demo"
                className="glass-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3.5 text-sm font-semibold text-white"
              >
                Request Free College Demo <ArrowRight className="h-4 w-4" />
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
                src="/images/marketing/home/home-computer-lab.jpg"
                alt="College students in computer lab using online exam portal"
                width={800}
                height={480}
                className="h-64 sm:h-72 w-full rounded-2xl object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Confirmed College Features */}
      <section className="py-16 bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          <ScrollReveal className="text-center max-w-2xl mx-auto">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-red-600 border border-red-100">
              <BookOpen className="h-3.5 w-3.5" /> Built-In College Modules
            </span>
            <h2 className="mt-3 text-2xl sm:text-3xl font-bold text-slate-900">
              Connected Workflows Across Academics, Campus Ops &amp; Finance
            </h2>
          </ScrollReveal>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {COLLEGE_FEATURES.map((feat, idx) => {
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
              Three practical steps to bring departments, labs, hostel, and fee accounts onto one platform.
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
            College ERP Frequently Asked Questions
          </h2>
          <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-xs">
            {COLLEGE_FAQS.map((faq) => (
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
                <ShieldCheck className="h-4 w-4 text-emerald-400" /> Tenant-Isolated Subdomain
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileSpreadsheet className="h-4 w-4 text-amber-300" /> Excel Bulk Migration
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-sky-400" /> Contact Us for Pricing
              </span>
            </div>
            <h3 className="text-2xl font-bold">See CampusCore Configured for Your College</h3>
            <p className="text-sm text-slate-300 max-w-xl mx-auto">
              Request a live walkthrough for your leadership and academic team, or visit our pricing page for institution billing details.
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
                href="/schools"
                className="glass-btn inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white"
              >
                For K-12 Schools <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </MarketingShell>
  );
}
