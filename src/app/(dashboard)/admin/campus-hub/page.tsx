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

  const [school, events, clubs, inventory] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, slug: true, city: true, tagline: true, admissionsOpen: true },
    }),
    prisma.campusEvent.findMany({ where: { schoolId }, orderBy: { eventDate: "asc" } }),
    prisma.club.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.inventoryItem.findMany({ where: { schoolId }, orderBy: { updatedAt: "desc" } }),
  ]);

  const domain = getAppDomain();
  const baseDomain = domain === "localhost" ? "campuscore.website" : domain;

  return (
    <AdminCampusHubClient
      schoolName={school?.name ?? "CampusCore"}
      schoolCity={school?.city ?? "India"}
      portalUrl={`https://${school?.slug ?? "sunrise"}.${baseDomain}`}
      initialTagline={school?.tagline ?? "Empowering Future Leaders with Holistic Education"}
      initialAdmissionsOpen={school?.admissionsOpen ?? true}
      initialEvents={events.map((e) => ({
        id: e.id,
        title: e.title,
        eventDate: e.eventDate.toISOString(),
        venue: e.venue,
        category: e.category,
      }))}
      initialClubs={clubs.map((c) => ({
        id: c.id,
        name: c.name,
        category: c.category,
        schedule: c.schedule,
      }))}
      initialInventory={inventory.map((i) => ({
        id: i.id,
        name: i.name,
        category: i.category,
        quantity: i.quantity,
        status: i.status,
      }))}
    />
  );
}
