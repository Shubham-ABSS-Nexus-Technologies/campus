import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { classifyHost, getRequestHost } from "@/lib/host";
import { PublicAdmissionsClient } from "@/components/saas/PublicAdmissionsClient";
import { buildPublicMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata: Metadata = buildPublicMetadata({
  title: "Online School Admissions | CampusCore ERP",
  description:
    "Submit your online school admission enquiry, select a class level, and connect directly with the school admissions office through CampusCore.",
  path: "/admissions",
});

export default async function PublicAdmissionsPage() {
  const hdrs = await headers();
  const host = getRequestHost(hdrs);
  const classified = classifyHost(host);
  const slug = hdrs.get("x-tenant-slug") ?? classified.tenantSlug ?? "sunrise";

  const school = await prisma.school.findUnique({
    where: { slug },
    select: {
      name: true,
      slug: true,
      city: true,
      board: true,
      classLevels: { orderBy: { displayOrder: "asc" }, select: { id: true, name: true } },
    },
  });

  if (!school) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 text-center">
        <div className="space-y-3">
          <h1 className="text-xl font-bold text-slate-900">Admission Portal Unavailable</h1>
          <Link href="/login" className="text-sm font-semibold text-red-600 underline">Go to Portal Login</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="text-center">
          <span className="rounded-full bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 border border-red-200">
            Online Admissions 2026–27
          </span>
          <h1 className="mt-3 text-3xl font-extrabold text-slate-900">{school.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {school.board} {school.city ? `· ${school.city}` : ""} — Submit your admission enquiry below.
          </p>
        </div>
        <PublicAdmissionsClient
          schoolName={school.name}
          schoolSlug={school.slug}
          classes={school.classLevels}
        />
      </div>
    </div>
  );
}
