import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { SchoolUnavailableCard } from "@/components/auth/SchoolUnavailableCard";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }

  const hdrs = await headers();
  const hostZone = hdrs.get("x-host-zone");
  const tenantSlug = hdrs.get("x-tenant-slug");

  if (hostZone === "SCHOOL_TENANT" && tenantSlug) {
    const school = await prisma.school.findUnique({
      where: { slug: tenantSlug },
      select: { isActive: true },
    });
    if (!school || !school.isActive) {
      return (
        <SchoolUnavailableCard
          slug={tenantSlug}
          suspended={Boolean(school && !school.isActive)}
        />
      );
    }
  }

  const branches = session.organizationId
    ? await prisma.school.findMany({
        where: { organizationId: session.organizationId, isActive: true },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <DashboardShell session={session} branches={branches}>
      {children}
    </DashboardShell>
  );
}
