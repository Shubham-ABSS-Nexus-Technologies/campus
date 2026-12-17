import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminExpensesClient } from "@/components/modules/AdminExpensesClient";

export default async function AccountantExpensesPage() {
  const session = await getSession();
  if (
    !session ||
    (session.role !== Role.ACCOUNTANT &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "expenses.manage"))
  ) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [expenses, feeAgg] = await Promise.all([
    prisma.schoolExpense.findMany({ where: { schoolId }, orderBy: { expenseDate: "desc" } }),
    prisma.feePayment.aggregate({
      where: { schoolId, status: "SUCCESS" },
      _sum: { amount: true },
    }),
  ]);

  const totalRevenue = Number(feeAgg._sum.amount ?? 0);
  const totalExpenses = expenses.reduce((sum, e) => sum + Number(e.amount), 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">School Expense Ledger</h1>
        <p className="text-sm text-slate-500">Log operational expenses and monitor cashflow against fee revenue.</p>
      </div>
      <AdminExpensesClient
        totalRevenue={totalRevenue}
        totalExpenses={totalExpenses}
        expenses={expenses.map((e) => ({
          id: e.id,
          title: e.title,
          category: e.category,
          amount: Number(e.amount),
          expenseDate: e.expenseDate.toISOString().slice(0, 10),
          vendor: e.vendor ?? "",
        }))}
      />
    </div>
  );
}
