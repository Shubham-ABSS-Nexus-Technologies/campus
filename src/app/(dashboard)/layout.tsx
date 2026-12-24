import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  getCachedOrgBranches,
  getCachedSchoolById,
  getCachedSchoolBySlug,
} from "@/lib/tenant-cache";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SchoolUnavailableCard } from "@/components/auth/SchoolUnavailableCard";
import type { TenantModuleFlags } from "@/lib/institution";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [session, hdrs] = await Promise.all([getSession(), headers()]);
  if (!session) {
    redirect("/login");
  }

  const hostZone = hdrs.get("x-host-zone");
  const tenantSlug = hdrs.get("x-tenant-slug");

  const [tenantSchool, branches, activeSchool] = await Promise.all([
    hostZone === "SCHOOL_TENANT" && tenantSlug
      ? getCachedSchoolBySlug(tenantSlug)
      : Promise.resolve(null),
    session.organizationId
      ? getCachedOrgBranches(session.organizationId)
      : Promise.resolve([]),
    session.schoolId
      ? getCachedSchoolById(session.schoolId)
      : Promise.resolve(null),
  ]);

  if (hostZone === "SCHOOL_TENANT" && tenantSlug) {
    if (!tenantSchool || !tenantSchool.isActive) {
      return (
        <SchoolUnavailableCard
          slug={tenantSlug}
          suspended={Boolean(tenantSchool && !tenantSchool.isActive)}
        />
      );
    }
  }

  const tenantModules: TenantModuleFlags | null = activeSchool
    ? {
        institutionType: activeSchool.institutionType,
        hasHostel: activeSchool.hasHostel,
        hasTransport: activeSchool.hasTransport,
        hasCourseRegistration: activeSchool.hasCourseRegistration,
        hasPlacements: activeSchool.hasPlacements,
        hasOnlineExam: activeSchool.hasOnlineExam,
        hasClubs: activeSchool.hasClubs,
        hasLibrary: activeSchool.hasLibrary,
      }
    : null;

  const brandingSource = activeSchool ?? tenantSchool;
  const schoolBranding = brandingSource
    ? {
        name: brandingSource.name,
        logoUrl: brandingSource.logoUrl,
        loginBgUrl: brandingSource.loginBgUrl,
        primaryColor: brandingSource.primaryColor,
      }
    : null;

  return (
    <DashboardShell
      session={session}
      branches={branches}
      tenantModules={tenantModules}
      schoolBranding={schoolBranding}
    >
      {children}
    </DashboardShell>
  );
}
