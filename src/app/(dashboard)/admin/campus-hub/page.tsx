import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getAppDomain } from "@/lib/host";
import { AdminCampusHubClient } from "@/components/modules/AdminCampusHubClient";

export default async function AdminCampusHubPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { name: true, slug: true, city: true },
  });

  const domain = getAppDomain();
  const baseDomain = domain === "localhost" ? "campuscore.website" : domain;

  return (
    <AdminCampusHubClient
      schoolName={school?.name ?? "CampusCore"}
      schoolCity={school?.city ?? "India"}
      portalUrl={`https://${school?.slug ?? "sunrise"}.${baseDomain}`}
    />
  );
}
