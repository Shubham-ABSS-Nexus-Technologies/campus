import Link from "next/link";
import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { IndianRupee, AlertCircle, Receipt, ArrowRight, Download } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getCachedSchoolById } from "@/lib/tenant-cache";
import { isModuleEnabledForTenant } from "@/lib/plan-config";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export default async function AccountantDashboard() {
  const session = await getSession();
  if (!session || (session.role !== Role.ACCOUNTANT && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);

  const [school, feeAgg, todayAgg, monthAgg, payrollAgg, expenseAgg, pendingInvoices, recentPayments, topDefaulters] = await Promise.all([
    getCachedSchoolById(schoolId),
    prisma.feePayment.aggregate({
      where: { schoolId, status: "SUCCESS" },
      _sum: { amount: true },
    }),
    prisma.feePayment.aggregate({
      where: { schoolId, status: "SUCCESS", paidAt: { gte: today } },
      _sum: { amount: true },
      _count: { id: true },
    }),
    prisma.feePayment.aggregate({
      where: { schoolId, status: "SUCCESS", paidAt: { gte: monthStart } },
      _sum: { amount: true },
    }),
    prisma.payrollRun.aggregate({
      where: { schoolId, status: "PAID" },
      _sum: { netPay: true },
    }),
    prisma.schoolExpense.aggregate({
      where: { schoolId },
      _sum: { amount: true },
    }),
    prisma.feeInvoice.findMany({
      where: { schoolId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
      select: { totalAmount: true, paidAmount: true },
    }),
    prisma.feePayment.findMany({
      where: { schoolId, status: "SUCCESS" },
      include: {
        student: { select: { firstName: true, lastName: true, admissionNumber: true } },
        invoice: { select: { title: true, invoiceNumber: true } },
      },
      orderBy: { paidAt: "desc" },
      take: 8,
    }),
    prisma.feeInvoice.findMany({
      where: { schoolId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
      include: {
        student: {
          select: {
            firstName: true,
            lastName: true,
            admissionNumber: true,
            section: { select: { name: true, classLevel: { select: { name: true } } } },
          },
        },
      },
      orderBy: { dueDate: "asc" },
      take: 5,
    }),
  ]);

  const totalCollected = Number(feeAgg._sum.amount ?? 0);
  const todayCollected = Number(todayAgg._sum.amount ?? 0);
  const monthCollected = Number(monthAgg._sum.amount ?? 0);
  const totalPayrollPaid = Number(payrollAgg._sum.netPay ?? 0);
  const totalExpensesPaid = Number(expenseAgg._sum.amount ?? 0);
  const netCashflow = totalCollected - (totalPayrollPaid + totalExpensesPaid);
  const todayReceiptsCount = todayAgg._count.id ?? 0;
  const pendingDues = pendingInvoices.reduce(
    (s, inv) => s + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Accountant &amp; Fee Desk</h1>
          <p className="text-sm text-slate-500">
            Live fee collections, pending dues, receipts, and Tally Prime exports.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/accountant/fees"
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
          >
            Open Fee Desk <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          {isModuleEnabledForTenant(school, "PAYROLL") && (
            <Link
              href="/accountant/integrations"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" /> Tally Export
            </Link>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Fee Collected (YTD)</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrencyINR(totalCollected)}</p>
            </div>
            <IndianRupee className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">This Month&apos;s Collection</p>
              <p className="text-2xl font-bold text-indigo-700 mt-1">{formatCurrencyINR(monthCollected)}</p>
              <p className="text-xs text-slate-400">Net Cashflow: {formatCurrencyINR(netCashflow)}</p>
            </div>
            <IndianRupee className="h-8 w-8 text-indigo-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Dues</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrencyINR(pendingDues)}</p>
              <p className="text-xs text-slate-400">{pendingInvoices.length} open invoice(s)</p>
            </div>
            <AlertCircle className="h-8 w-8 text-red-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Today&apos;s Receipts</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrencyINR(todayCollected)}</p>
              <p className="text-xs text-slate-400">{todayReceiptsCount} receipt(s) today</p>
            </div>
            <Receipt className="h-8 w-8 text-blue-600" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Receipt className="h-5 w-5 text-red-600" />
            Recent Fee Transactions
          </CardTitle>
          <Link href="/accountant/fees" className="text-xs font-semibold text-red-600 hover:underline">
            Manage All →
          </Link>
        </CardHeader>
        <CardContent>
          {recentPayments.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Receipt #</th>
                    <th className="py-2 pr-4">Student</th>
                    <th className="py-2 pr-4">Invoice</th>
                    <th className="py-2 pr-4">Method</th>
                    <th className="py-2">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs">{p.receiptNumber}</td>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {p.student.firstName} {p.student.lastName}{" "}
                        <span className="text-xs font-normal text-slate-400">({p.student.admissionNumber})</span>
                      </td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{p.invoice.title}</td>
                      <td className="py-2.5 pr-4"><Badge variant="outline">{p.paymentMethod}</Badge></td>
                      <td className="py-2.5 font-bold text-emerald-700">{formatCurrencyINR(Number(p.amount))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-slate-500">No fee payments recorded yet.</p>
          )}
        </CardContent>
      </Card>

      {/* Outflows Summary + Top Overdue Defaulters */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Outflows &amp; Quick Desk Links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-slate-600">Paid Staff Payroll (YTD)</span>
              <strong className="text-slate-900">{formatCurrencyINR(totalPayrollPaid)}</strong>
            </div>
            <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5">
              <span className="text-slate-600">Recorded Expenses (YTD)</span>
              <strong className="text-red-600">{formatCurrencyINR(totalExpensesPaid)}</strong>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2">
              <Link
                href="/accountant/daybook"
                className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Counter Day-Book
              </Link>
              <Link
                href="/accountant/concessions"
                className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Scholarships
              </Link>
              {isModuleEnabledForTenant(school, "PAYROLL") && (
                <>
                  <Link
                    href="/accountant/payroll"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Staff Payroll
                  </Link>
                  <Link
                    href="/accountant/expenses"
                    className="rounded-lg border border-slate-200 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Expense Ledger
                  </Link>
                </>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Oldest Pending Fee Invoices</CardTitle>
            <Link href="/accountant/fees" className="text-xs font-semibold text-red-600 hover:underline">
              Collect Fees →
            </Link>
          </CardHeader>
          <CardContent className="divide-y divide-slate-100">
            {topDefaulters.length === 0 ? (
              <p className="py-4 text-sm text-slate-500">All student fee invoices are settled.</p>
            ) : (
              topDefaulters.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {inv.student.firstName} {inv.student.lastName}{" "}
                      <span className="text-xs font-normal text-slate-500">
                        ({inv.student.section.classLevel.name}-{inv.student.section.name} · {inv.student.admissionNumber})
                      </span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {inv.invoiceNumber} · {inv.title} · Due {new Date(inv.dueDate).toLocaleDateString("en-IN")}
                    </p>
                  </div>
                  <Badge variant="danger">
                    {formatCurrencyINR(Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)))}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
