import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { HrOpsClient } from "@/components/modules/HrOpsClient";

export default async function HrOpsPage() {
  const session = await getSession();
  if (!session || (!hasActivePermission(session, "hr.manage") && !hasActivePermission(session, "payroll.approve"))) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [staff, todayAtt, leaves, payrolls] = await Promise.all([
    prisma.staffProfile.findMany({
      where: { schoolId },
      include: { user: { select: { id: true, name: true, email: true, role: true, isActive: true } } },
      orderBy: { designation: "asc" },
    }),
    prisma.staffAttendance.findMany({
      where: { schoolId, date: today },
    }),
    prisma.leaveApplication.findMany({
      where: { schoolId, studentId: null },
      include: { applicant: { select: { name: true, role: true } } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.payrollRun.findMany({
      where: { schoolId },
      include: { staff: { include: { user: { select: { name: true } } } } },
      orderBy: [{ month: "desc" }, { paidAt: "desc" }],
      take: 40,
    }),
  ]);

  const attMap = new Map(todayAtt.map((a) => [a.staffId, a.status]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">HR &amp; Payroll Operations</h1>
        <p className="text-sm text-slate-500">
          Manage staff attendance, approve faculty/staff leave requests, and run monthly payroll.
        </p>
      </div>
      <HrOpsClient
        staff={staff.map((s) => ({
          id: s.id,
          name: s.user.name,
          email: s.user.email,
          employeeId: s.employeeCode,
          designation: s.designation,
          department: s.department ?? "General",
          isActive: s.user.isActive,
          todayStatus: attMap.get(s.id) ?? "UNMARKED",
        }))}
        leaves={leaves.map((l) => ({
          id: l.id,
          applicantName: l.applicant.name,
          role: l.applicant.role === Role.TEACHER ? "Faculty" : "Staff",
          fromDate: l.fromDate.toISOString().slice(0, 10),
          toDate: l.toDate.toISOString().slice(0, 10),
          reason: l.reason,
          status: l.status,
        }))}
        payrolls={payrolls.map((p) => ({
          id: p.id,
          staffName: p.staff.user.name,
          month: p.month,
          netPay: Number(p.netPay),
          unpaidLeaveDays: p.unpaidLeaveDays,
          status: p.status,
        }))}
      />
    </div>
  );
}
