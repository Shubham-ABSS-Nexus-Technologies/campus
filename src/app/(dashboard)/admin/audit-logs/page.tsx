import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AuditLogsClient } from "@/components/modules/AuditLogsClient";

export default async function AdminAuditLogsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const logs = await prisma.auditLog.findMany({
    where: { schoolId },
    include: { user: { select: { name: true, role: true } } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Governance &amp; Audit Logs</h1>
        <p className="text-sm text-slate-500">
          Immutable trail of fee waivers, marks edits, TC issuance, payroll runs, and settings updates.
        </p>
      </div>
      <AuditLogsClient
        logs={logs.map((l) => ({
          id: l.id,
          actor: `${l.user.name} (${l.user.role})`,
          action: l.action,
          entityType: l.entityType,
          entityId: l.entityId,
          reason: l.reason ?? "",
          previousData: l.previousData ? JSON.stringify(l.previousData) : null,
          newData: l.newData ? JSON.stringify(l.newData) : null,
          createdAt: l.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
