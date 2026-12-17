import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { LeavesCenterClient } from "@/components/modules/LeavesCenterClient";

export default async function LeavesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const canReview =
    session.role === Role.SCHOOL_ADMIN ||
    session.role === Role.TEACHER ||
    hasActivePermission(session, "hr.manage");
  const canSubmit =
    session.role === Role.STUDENT ||
    session.role === Role.PARENT ||
    session.role === Role.TEACHER;

  const leaves = await prisma.leaveApplication.findMany({
    where: {
      schoolId,
      ...(canReview ? {} : { applicantUserId: session.userId }),
    },
    include: {
      applicant: { select: { name: true } },
      student: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 60,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Leave Management Center</h1>
        <p className="text-sm text-slate-500">
          Submit leave applications and review pending student or faculty leave requests.
        </p>
      </div>
      <LeavesCenterClient
        canSubmit={canSubmit}
        canReview={canReview}
        initialLeaves={leaves.map((l) => ({
          id: l.id,
          applicantName: l.applicant.name,
          studentName: l.student ? `${l.student.firstName} ${l.student.lastName}` : null,
          fromDate: l.fromDate.toISOString().slice(0, 10),
          toDate: l.toDate.toISOString().slice(0, 10),
          reason: l.reason,
          status: l.status,
        }))}
      />
    </div>
  );
}
