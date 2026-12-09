import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { classifyHost } from "@/lib/host";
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
  const host = hdrs.get("host");
  const headerZone = hdrs.get("x-host-zone");
  const headerSlug = hdrs.get("x-tenant-slug");

  const classified = classifyHost(host, params.mode ?? null);
  const zone = (headerZone as typeof classified.zone | null) ?? classified.zone;
  const tenantSlug = headerSlug ?? classified.tenantSlug;

  if (zone === "ROOT_MARKETING") {
    return <FindSchoolPortal currentHost={host} />;
  }

  if (zone === "PLATFORM_ADMIN") {
    return <LoginClient mode="PLATFORM_ADMIN" />;
  }

  // SCHOOL_TENANT
  const school = tenantSlug
    ? await prisma.school.findUnique({
        where: { slug: tenantSlug },
        select: {
          name: true,
          slug: true,
          logoUrl: true,
          city: true,
          board: true,
          isActive: true,
        },
      })
    : null;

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
        city: school.city,
        board: school.board,
      }}
    />
  );
}
