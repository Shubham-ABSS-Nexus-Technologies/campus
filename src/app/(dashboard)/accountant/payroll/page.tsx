import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminPayrollClient } from "@/components/modules/AdminPayrollClient";

export default async function AccountantPayrollPage() {
  const session = await getSession();
  if (
    !session ||
    (session.role !== Role.ACCOUNTANT &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "payroll.approve"))
  ) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const runs = await prisma.payrollRun.findMany({
    where: { schoolId },
    include: { staff: { include: { user: { select: { name: true } } } } },
    orderBy: [{ month: "desc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Staff Payroll &amp; Salary Slips</h1>
        <p className="text-sm text-slate-500">
          Generate monthly payroll, review unpaid leave deductions, and print staff salary slips.
        </p>
      </div>
      <AdminPayrollClient
        schoolName={session.schoolName ?? "CampusCore"}
        initialRuns={runs.map((r) => ({
          id: r.id,
          month: r.month,
          staffName: r.staff.user.name,
          employeeCode: r.staff.employeeCode,
          designation: r.staff.designation,
          basicSalary: Number(r.basicSalary),
          allowances: Number(r.allowances),
          deductions: Number(r.deductions),
          netPay: Number(r.netPay),
          unpaidLeaveDays: r.unpaidLeaveDays,
          status: r.status,
        }))}
      />
    </div>
  );
}
