import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherHrClient } from "@/components/teacher/TeacherHrClient";

export default async function TeacherHrPage() {
  const { session, schoolId, staff, flags } = await getTeacherContext();

  const [leaves, payslips] = await Promise.all([
    prisma.leaveApplication.findMany({
      where: { schoolId, applicantUserId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    staff
      ? prisma.payrollRun.findMany({
          where: { schoolId, staffId: staff.id },
          orderBy: { month: "desc" },
          take: 12,
        })
      : [],
  ]);

  return (
    <TeacherHrClient
      isCollege={flags.institutionType === "COLLEGE"}
      initialLeaves={leaves.map((l) => ({
        id: l.id,
        fromDate: l.fromDate.toISOString(),
        toDate: l.toDate.toISOString(),
        reason: l.reason,
        status: l.status,
      }))}
      payslips={payslips.map((p) => ({
        id: p.id,
        month: p.month,
        basicSalary: Number(p.basicSalary),
        allowances: Number(p.allowances),
        deductions: Number(p.deductions),
        netPay: Number(p.netPay),
        status: p.status,
        paidAt: p.paidAt.toISOString(),
      }))}
    />
  );
}
