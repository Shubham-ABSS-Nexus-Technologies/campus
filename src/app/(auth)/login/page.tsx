import { headers } from "next/headers";
import { classifyHost, getRequestHost } from "@/lib/host";
import { FindSchoolPortal } from "@/components/auth/FindSchoolPortal";
import { SchoolUnavailableCard } from "@/components/auth/SchoolUnavailableCard";
import { LoginClient } from "@/components/auth/LoginClient";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const hdrs = await headers();
  const params = await searchParams;
  const host = getRequestHost(hdrs);
  const headerZone = hdrs.get("x-host-zone");
  const headerSlug = hdrs.get("x-tenant-slug");

  const classified = classifyHost(host, params.mode ?? null);
  const zone = (headerZone as typeof classified.zone | null) ?? classified.zone;
  const tenantSlug = headerSlug ?? classified.tenantSlug;

  if (zone === "ROOT_MARKETING") {
    return <FindSchoolPortal currentHost={host} />;
  }

  if (zone === "PLATFORM_ADMIN") {
    const { getCachedPlatformBranding } = await import("@/lib/tenant-cache");
    const platformBranding = await getCachedPlatformBranding();
    return <LoginClient mode="PLATFORM_ADMIN" platformBranding={platformBranding} />;
  }

  // SCHOOL_TENANT: lazily import Prisma only for tenant subdomains
  let school: {
    name: string;
    slug: string;
    logoUrl: string | null;
    loginBgUrl: string | null;
    primaryColor: string;
    city: string | null;
    board: string;
    isActive: boolean;
  } | null = null;

  if (tenantSlug) {
    const { prisma } = await import("@/lib/prisma");
    school = await prisma.school.findUnique({
      where: { slug: tenantSlug },
      select: {
        name: true,
        slug: true,
        logoUrl: true,
        loginBgUrl: true,
        primaryColor: true,
        city: true,
        board: true,
        isActive: true,
      },
    });
  }

  if (!school || !school.isActive) {
    return (
      <SchoolUnavailableCard
        slug={tenantSlug}
        suspended={Boolean(school && !school.isActive)}
      />
    );
  }

  return (
    <LoginClient
      mode="SCHOOL_TENANT"
      school={{
        name: school.name,
        slug: school.slug,
        logoUrl: school.logoUrl,
        loginBgUrl: school.loginBgUrl,
        primaryColor: school.primaryColor,
        city: school.city,
        board: school.board,
      }}
    />
  );
}
