import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminPayrollClient } from "@/components/modules/AdminPayrollClient";

export default async function AdminPayrollPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const runs = await prisma.payrollRun.findMany({
    where: { schoolId },
    include: { staff: { include: { user: { select: { name: true } } } } },
    orderBy: [{ month: "desc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Monthly Payroll &amp; Salary Slips</h1>
        <p className="text-sm text-slate-500">
          Auto-calculate net pay (Basic + 15% Allowances − Unpaid Leave Deductions) and print PDF salary slips.
        </p>
      </div>
      <AdminPayrollClient
        schoolName={session.schoolName ?? "Sunrise Public School"}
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
