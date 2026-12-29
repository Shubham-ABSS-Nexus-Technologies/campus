import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuperAdminRevenueClient } from "@/components/modules/SuperAdminRevenueClient";

export default async function SuperAdminRevenuePage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const schools = await prisma.school.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { students: true } } },
  });

  return (
    <SuperAdminRevenueClient
      initialSchools={schools.map((s) => ({
        id: s.id,
        name: s.name,
        slug: s.slug,
        subscriptionPlan: s.subscriptionPlan,
        institutionType: s.institutionType,
        studentCap: s.studentCap,
        studentCount: s._count.students,
        subscriptionExpiresAt: s.subscriptionExpiresAt
          ? s.subscriptionExpiresAt.toISOString()
          : null,
        isActive: s.isActive,
      }))}
    />
  );
}
