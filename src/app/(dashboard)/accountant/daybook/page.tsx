import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { DaybookClient } from "@/components/modules/DaybookClient";

export default async function AccountantDaybookPage() {
  const session = await getSession();
  if (
    !session ||
    (session.role !== Role.ACCOUNTANT &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "fees.collect"))
  ) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [pendingInvoices, payments] = await Promise.all([
    prisma.feeInvoice.findMany({
      where: { schoolId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
      include: { student: { select: { firstName: true, lastName: true } } },
      orderBy: { dueDate: "asc" },
      take: 50,
    }),
    prisma.feePayment.findMany({
      where: { schoolId, status: "SUCCESS" },
      include: { student: { select: { firstName: true, lastName: true } } },
      orderBy: { paidAt: "desc" },
      take: 80,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Counter Fee Collection &amp; Day-Book</h1>
        <p className="text-sm text-slate-500">Record cash/cheque/UPI counter receipts and export daily reconciliation.</p>
      </div>
      <DaybookClient
        pendingInvoices={pendingInvoices.map((inv) => ({
          id: inv.id,
          label: `${inv.student.firstName} ${inv.student.lastName} — ${inv.invoiceNumber}`,
          balance: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
        }))}
        payments={payments.map((p) => ({
          id: p.id,
          receiptNumber: p.receiptNumber,
          studentName: `${p.student.firstName} ${p.student.lastName}`,
          amount: Number(p.amount),
          method: p.paymentMethod,
          paidAt: p.paidAt.toISOString(),
        }))}
      />
    </div>
  );
}
