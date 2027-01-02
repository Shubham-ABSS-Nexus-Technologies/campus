import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { JobsClient } from "@/components/saas/JobsClient";
import { buildSubdomainUrl, getAppDomain, getRequestHost, getRequestProto } from "@/lib/host";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { prisma } from "@/lib/prisma";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Careers & Campus Hiring | CampusCore ERP",
  description:
    "Explore engineering and operations openings at CampusCore along with faculty and leadership opportunities across partner schools and colleges.",
  path: "/jobs",
});

const DEFAULT_JOBS = [
  {
    title: "Senior Full-Stack Engineer (Next.js + Prisma)",
    org: "CampusCore Engineering",
    location: "Bengaluru / Remote",
    jobType: "Full-Time",
    summary: "Build high-throughput multi-tenant ERP modules, RBAC engines, and real-time analytics.",
  },
  {
    title: "Campus Onboarding & Success Specialist",
    org: "CampusCore Operations",
    location: "Delhi NCR / Hybrid",
    jobType: "Full-Time",
    summary: "Help CBSE/ICSE schools and universities migrate student data, fee structures, and timetables.",
  },
  {
    title: "Assistant Professor — Computer Science",
    org: "Apex Institute of Technology (Partner)",
    location: "Bengaluru",
    jobType: "Faculty",
    summary: "Teach undergraduate Data Structures, Cloud Systems, and mentor capstone projects.",
  },
  {
    title: "PGT Mathematics & Olympiad Coordinator",
    org: "Sunrise Public School (Partner)",
    location: "New Delhi",
    jobType: "Faculty",
    summary: "Lead senior secondary Mathematics instruction and NEP competency assessments.",
  },
];

export default async function JobsPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);

  const [platformBrand, existingJobs] = await Promise.all([
    getCachedPlatformBranding(),
    prisma.jobPosting.findMany({
      where: { isActive: true },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  let jobs = existingJobs;
  if (jobs.length === 0) {
    const totalCount = await prisma.jobPosting.count();
    if (totalCount === 0) {
      await prisma.jobPosting.createMany({ data: DEFAULT_JOBS });
      jobs = await prisma.jobPosting.findMany({
        where: { isActive: true },
        orderBy: { createdAt: "desc" },
      });
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 text-lg font-bold text-slate-900">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={platformBrand.logoUrl || "/images/campuscore-logo.svg"}
              alt="CampusCore Logo"
              className="h-8 w-8 rounded-full object-contain bg-white p-0.5 border border-slate-200"
            />
            <span>CampusCore <span className="text-red-600">Careers</span></span>
          </Link>
          <div className="flex gap-4 text-xs font-semibold text-slate-600">
            <a href={buildSubdomainUrl("hub", "/", host)} className="hover:text-slate-900">Campus Hub</a>
            <a href={`${getRequestProto(hdrs, host)}://${getAppDomain()}/book-demo`} className="hover:text-slate-900">Book Free Demo</a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 space-y-8">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">Careers &amp; Campus Hiring</h1>
          <p className="mt-2 text-sm text-slate-600">
            Join CampusCore Engineering or explore faculty and leadership openings across partner institutions.
          </p>
        </div>
        <JobsClient
          jobs={jobs.map((j) => ({
            id: j.id,
            title: j.title,
            org: j.org,
            location: j.location,
            type: j.jobType,
            summary: j.summary,
          }))}
        />
      </main>
    </div>
  );
}
