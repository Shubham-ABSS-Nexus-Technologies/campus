import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { GroupOverviewClient } from "@/components/modules/GroupOverviewClient";

export default async function GroupOverviewPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "org.overview")) {
    redirect("/login");
  }

  const orgId = session.organizationId;
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const branches = await prisma.school.findMany({
    where: orgId ? { organizationId: orgId } : { id: session.schoolId ?? undefined },
    include: {
      _count: { select: { students: true, staffProfiles: true } },
      feePayments: { where: { status: "SUCCESS" }, select: { amount: true } },
      feeInvoices: { where: { status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } }, select: { totalAmount: true, paidAmount: true } },
      schoolExpenses: { select: { amount: true } },
      attendanceRecords: {
        where: { date: { gte: todayStart } },
        select: { status: true },
      },
    },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Group Leadership Overview</h1>
        <p className="text-sm text-slate-500">
          Consolidated cross-branch financials, dues, expenses, and live attendance across your education group.
        </p>
      </div>
      <GroupOverviewClient
        branches={branches.map((b) => ({
          id: b.id,
          name: b.name,
          slug: b.slug,
          city: b.city ?? "Main Campus",
          board: b.board,
          plan: b.subscriptionPlan,
          isActive: b.isActive,
          studentCount: b._count.students,
          staffCount: b._count.staffProfiles,
          collectedRevenue: b.feePayments.reduce((s, p) => s + Number(p.amount), 0),
          pendingDues: b.feeInvoices.reduce(
            (s, inv) => s + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
            0
          ),
          totalExpenses: b.schoolExpenses.reduce((s, e) => s + Number(e.amount), 0),
          presentToday: b.attendanceRecords.filter((r) => r.status === "PRESENT" || r.status === "LATE").length,
          attendanceMarkedToday: b.attendanceRecords.length,
        }))}
      />
    </div>
  );
}
