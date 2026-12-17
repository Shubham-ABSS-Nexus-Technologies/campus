import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getPlanSpec } from "@/lib/plan-limits";
import { AdminBillingClient } from "@/components/modules/AdminBillingClient";

export default async function AdminBillingPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, activeStudents] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { subscriptionPlan: true, studentCap: true, subscriptionExpiresAt: true },
    }),
    prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
  ]);

  const plan = getPlanSpec(school?.subscriptionPlan);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Billing &amp; Subscription Plan</h1>
        <p className="text-sm text-slate-500">
          Monitor student seat capacity and upgrade or renew your CampusCore SaaS plan.
        </p>
      </div>
      <AdminBillingClient
        currentPlan={school?.subscriptionPlan ?? "STARTER"}
        activeStudents={activeStudents}
        maxStudents={Math.max(school?.studentCap ?? plan.maxStudents, plan.maxStudents)}
        expiresAt={school?.subscriptionExpiresAt?.toISOString() ?? null}
      />
    </div>
  );
}
