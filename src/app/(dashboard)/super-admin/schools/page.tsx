import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuperAdminControlsClient } from "@/components/modules/SuperAdminControlsClient";

export default async function SuperAdminSchoolsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const schools = await prisma.school.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { students: true, users: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tenant SaaS Controls</h1>
        <p className="text-sm text-slate-500">
          Manage subscription tiers, student caps, expiry dates, and module feature flags per school.
        </p>
      </div>
      <SuperAdminControlsClient
        initialSchools={schools.map((s) => ({
          id: s.id,
          name: s.name,
          slug: s.slug,
          subscriptionPlan: s.subscriptionPlan,
          studentCap: s.studentCap,
          subscriptionExpiresAt: s.subscriptionExpiresAt?.toISOString().slice(0, 10) ?? "",
          enabledModules: s.enabledModules,
          isActive: s.isActive,
          studentCount: s._count.students,
          institutionType: s.institutionType,
          credentialDeliveryMode: s.credentialDeliveryMode,
          hasHostel: s.hasHostel,
          hasTransport: s.hasTransport,
          hasCourseRegistration: s.hasCourseRegistration,
          hasPlacements: s.hasPlacements,
          hasOnlineExam: s.hasOnlineExam,
          hasClubs: s.hasClubs,
          hasLibrary: s.hasLibrary,
          logoUrl: s.logoUrl ?? "",
          loginBgUrl: s.loginBgUrl ?? "",
          primaryColor: s.primaryColor ?? "#dc2626",
        }))}
      />
    </div>
  );
}
