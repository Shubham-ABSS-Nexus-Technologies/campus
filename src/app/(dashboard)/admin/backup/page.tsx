import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminBackupClient } from "@/components/modules/AdminBackupClient";

export default async function AdminBackupPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, students, staff, parents, invoices] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        name: true,
        minPasswordLength: true,
        sessionTtlDays: true,
        enforceSecurityHeaders: true,
      },
    }),
    prisma.studentProfile.count({ where: { schoolId } }),
    prisma.staffProfile.count({ where: { schoolId } }),
    prisma.parentProfile.count({ where: { schoolId } }),
    prisma.feeInvoice.count({ where: { schoolId } }),
  ]);

  return (
    <AdminBackupClient
      schoolName={school?.name ?? "CampusCore"}
      stats={{ students, staff, parents, invoices }}
      initialPolicy={{
        minPasswordLength: school?.minPasswordLength ?? 6,
        sessionTtlDays: school?.sessionTtlDays ?? 7,
        enforceSecurityHeaders: school?.enforceSecurityHeaders ?? true,
      }}
    />
  );
}
