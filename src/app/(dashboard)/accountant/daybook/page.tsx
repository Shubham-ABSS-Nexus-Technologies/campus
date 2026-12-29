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

  const [school, pendingInvoices, payments] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { name: true } }),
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
    }),
    prisma.feePayment.findMany({
      where: { schoolId, status: "SUCCESS" },
      include: {
        student: { select: { firstName: true, lastName: true, admissionNumber: true } },
        invoice: { select: { title: true } },
      },
      orderBy: { paidAt: "desc" },
      take: 250,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Counter Fee Collection &amp; Day-Book</h1>
        <p className="text-sm text-slate-500">
          Search any student invoice, record Cash / Cheque / UPI counter receipts, print bills, and export daily reconciliation.
        </p>
      </div>
      <DaybookClient
        schoolName={school?.name ?? "CampusCore School"}
        pendingInvoices={pendingInvoices.map((inv) => ({
          id: inv.id,
          label: `${inv.student.firstName} ${inv.student.lastName} (${inv.student.admissionNumber}) — ${inv.title}`,
          className: `${inv.student.section.classLevel.name}-${inv.student.section.name}`,
          invoiceNumber: inv.invoiceNumber,
          balance: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
        }))}
        initialPayments={payments.map((p) => ({
          id: p.id,
          receiptNumber: p.receiptNumber,
          studentName: `${p.student.firstName} ${p.student.lastName} (${p.student.admissionNumber})`,
          invoiceTitle: p.invoice.title,
          amount: Number(p.amount),
          method: p.paymentMethod,
          transactionRef: p.transactionRef,
          chequeNumber: p.chequeNumber,
          chequeBank: p.chequeBank,
          paidAt: p.paidAt.toISOString(),
        }))}
      />
    </div>
  );
}
