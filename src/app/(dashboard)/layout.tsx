import type { Metadata } from "next";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import {
  getCachedOrgBranches,
  getCachedPlatformBranding,
  getCachedSchoolById,
  getCachedSchoolBySlug,
} from "@/lib/tenant-cache";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SchoolUnavailableCard } from "@/components/auth/SchoolUnavailableCard";
import { canAccessBranch } from "@/lib/branch-access";
import type { TenantModuleFlags } from "@/lib/institution";

export async function generateMetadata(): Promise<Metadata> {
  const [session, hdrs] = await Promise.all([getSession(), headers()]);
  const hostZone = hdrs.get("x-host-zone");
  const tenantSlug = hdrs.get("x-tenant-slug");

  let school = null;
  if (session?.schoolId) {
    school = await getCachedSchoolById(session.schoolId);
  } else if (hostZone === "SCHOOL_TENANT" && tenantSlug) {
    school = await getCachedSchoolBySlug(tenantSlug);
  }

  if (school) {
    const icon = school.logoUrl || "/images/campuscore-logo.svg";
    return {
      title: `${school.name} — Portal`,
      icons: { icon, apple: icon },
    };
  }

  const platform = await getCachedPlatformBranding();
  const icon = platform.logoUrl || "/images/campuscore-logo.svg";
  return {
    title: platform.platformName || "CampusCore Platform Control",
    icons: { icon, apple: icon },
  };
}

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

  const [tenantSchool, orgBranches, activeSchool] = await Promise.all([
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

  const branches = orgBranches.filter(
    (b) =>
      session.role === "SUPER_ADMIN" ||
      canAccessBranch({
        homeSchoolId: session.schoolId,
        targetBranchId: b.id,
        assignments: session.assignments,
      })
  );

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

  const mods = activeSchool?.enabledModules;
  const hasMod = (k: string, flag: boolean) =>
    Array.isArray(mods) ? mods.includes(k) && flag : flag;

  const tenantModules: TenantModuleFlags | null = activeSchool
    ? {
        institutionType: activeSchool.institutionType,
        hasHostel: hasMod("HOSTEL", activeSchool.hasHostel),
        hasTransport: hasMod("TRANSPORT", activeSchool.hasTransport),
        hasCourseRegistration: hasMod("PLACEMENTS", activeSchool.hasCourseRegistration),
        hasPlacements: hasMod("PLACEMENTS", activeSchool.hasPlacements),
        hasOnlineExam: hasMod("ONLINE_EXAMS", activeSchool.hasOnlineExam),
        hasClubs: hasMod("COMMUNICATION", activeSchool.hasClubs),
        hasLibrary: hasMod("LIBRARY", activeSchool.hasLibrary),
      }
    : null;

  const brandingSource = activeSchool ?? tenantSchool;
  const isPlatformControl = !brandingSource;
  const platformBranding = isPlatformControl ? await getCachedPlatformBranding() : null;

  const schoolBranding = brandingSource
    ? {
        name: brandingSource.name,
        logoUrl: brandingSource.logoUrl,
        loginBgUrl: brandingSource.loginBgUrl,
        primaryColor: brandingSource.primaryColor,
      }
    : platformBranding
    ? {
        name: platformBranding.platformName,
        logoUrl: platformBranding.logoUrl,
        loginBgUrl: platformBranding.loginBgUrl,
        primaryColor: platformBranding.primaryColor,
      }
    : null;

  const tenantPlan = activeSchool
    ? {
        subscriptionPlan: activeSchool.subscriptionPlan,
        enabledModules: activeSchool.enabledModules,
        institutionType: activeSchool.institutionType,
      }
    : null;

  return (
    <DashboardShell
      session={session}
      branches={branches}
      tenantModules={tenantModules}
      tenantPlan={tenantPlan}
      schoolBranding={schoolBranding}
      isPlatformControl={isPlatformControl}
    >
      {children}
    </DashboardShell>
  );
}
