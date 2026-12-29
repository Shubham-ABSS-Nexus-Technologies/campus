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

  const [school, activeStudents, historyLogs] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        name: true,
        email: true,
        phone: true,
        institutionType: true,
        subscriptionPlan: true,
        studentCap: true,
        subscriptionExpiresAt: true,
      },
    }),
    prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.auditLog.findMany({
      where: { schoolId, entityType: "SUBSCRIPTION_UPGRADED" },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);

  const instType = school?.institutionType === "COLLEGE" ? "COLLEGE" : "SCHOOL";
  const plan = getPlanSpec(school?.subscriptionPlan, instType);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Billing &amp; Subscription Plan</h1>
        <p className="text-sm text-slate-500">
          Monitor student seat capacity, review GST plan breakdowns, and download subscription invoices.
        </p>
      </div>
      <AdminBillingClient
        schoolName={school?.name ?? "CampusCore School"}
        schoolEmail={school?.email ?? ""}
        schoolPhone={school?.phone ?? ""}
        institutionType={instType}
        currentPlan={school?.subscriptionPlan ?? "STARTER"}
        activeStudents={activeStudents}
        maxStudents={Math.max(school?.studentCap ?? plan.maxStudents, plan.maxStudents)}
        expiresAt={school?.subscriptionExpiresAt?.toISOString() ?? null}
        history={historyLogs.map((h) => {
          const data = (h.newData ?? {}) as Record<string, unknown>;
          return {
            id: h.id,
            invoiceRef: String(data.invoiceRef ?? h.entityId),
            planTier: String(data.planTier ?? "PRO"),
            billingCycle: String(data.billingCycle ?? "MONTHLY"),
            totalPayable: Number(data.totalPayable ?? 0),
            paymentRef: String(data.paymentRef ?? "PORTAL"),
            createdAt: h.createdAt.toISOString(),
          };
        })}
      />
    </div>
  );
}
