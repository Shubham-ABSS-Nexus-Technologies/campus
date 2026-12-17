import { notFound, redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { PrintButton } from "@/components/student/PrintButton";

export default async function StaffPayslipPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);
  const { id } = await params;

  const [run, school] = await Promise.all([
    prisma.payrollRun.findFirst({
      where: { id, schoolId },
      include: {
        staff: { include: { user: { select: { id: true, name: true, email: true } } } },
      },
    }),
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, address: true, city: true },
    }),
  ]);

  if (!run || !school) notFound();

  const isPrivileged = session.role === Role.SCHOOL_ADMIN || session.role === Role.ACCOUNTANT;
  if (!isPrivileged && run.staff.user.id !== session.userId) {
    redirect("/login");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-xl font-bold text-slate-900">Salary Slip — {run.month}</h1>
        <PrintButton label="Print / Save Payslip" />
      </div>

      <div className="rounded-2xl border-2 border-slate-800 bg-white p-8 shadow-sm space-y-6 print:border print:shadow-none">
        <div className="border-b-2 border-slate-200 pb-4 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{school.name}</h2>
            <p className="text-xs text-slate-500">{school.address ?? school.city ?? "India"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase text-red-700">Payslip</p>
            <p className="text-sm font-semibold">{run.month}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-4 text-xs">
          <div><span className="text-slate-500">Employee Name:</span><p className="font-bold text-slate-900">{run.staff.user.name}</p></div>
          <div><span className="text-slate-500">Employee Code:</span><p className="font-mono font-bold text-slate-900">{run.staff.employeeCode}</p></div>
          <div><span className="text-slate-500">Designation:</span><p className="font-bold text-slate-900">{run.staff.designation}</p></div>
          <div><span className="text-slate-500">Status:</span><p className="font-bold text-emerald-700">{run.status}</p></div>
        </div>

        <table className="w-full text-sm border-collapse">
          <tbody className="divide-y divide-slate-200">
            <tr><td className="py-2 text-slate-600">Basic Pay</td><td className="py-2 text-right font-semibold">₹{Number(run.basicSalary).toLocaleString("en-IN")}</td></tr>
            <tr><td className="py-2 text-slate-600">Allowances (HRA / DA)</td><td className="py-2 text-right font-semibold text-emerald-700">+ ₹{Number(run.allowances).toLocaleString("en-IN")}</td></tr>
            <tr><td className="py-2 text-slate-600">Deductions ({run.unpaidLeaveDays} Unpaid Leave Days)</td><td className="py-2 text-right font-semibold text-red-600">− ₹{Number(run.deductions).toLocaleString("en-IN")}</td></tr>
            <tr className="bg-slate-50 font-bold"><td className="py-3 px-2 text-slate-900">Net Payable</td><td className="py-3 px-2 text-right text-lg text-slate-900">₹{Number(run.netPay).toLocaleString("en-IN")}</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}
