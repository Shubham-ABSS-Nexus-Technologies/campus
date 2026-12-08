import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { ParentFeesClient } from "@/components/modules/ParentFeesClient";

export default async function ParentFeesPage() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const parent = await prisma.parentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: { children: true },
  });
  const childIds = parent?.children.map((c) => c.studentId) ?? [];

  const invoices = await prisma.feeInvoice.findMany({
    where: { schoolId, studentId: { in: childIds } },
    include: {
      student: { include: { section: { include: { classLevel: true } } } },
      items: { include: { feeHead: true } },
      payments: { orderBy: { paidAt: "desc" } },
    },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fee Payment &amp; Official Receipts</h1>
        <p className="text-sm text-slate-500">
          Pay pending school fees via UPI/Card and download printable PDF receipts.
        </p>
      </div>
      <ParentFeesClient
        schoolName={session.schoolName ?? "Sunrise Public School"}
        initialInvoices={invoices.map((inv) => ({
          id: inv.id,
          invoiceNumber: inv.invoiceNumber,
          title: inv.title,
          dueDate: inv.dueDate.toISOString().slice(0, 10),
          totalAmount: Number(inv.totalAmount),
          paidAmount: Number(inv.paidAmount),
          status: inv.status,
          studentName: `${inv.student.firstName} ${inv.student.lastName}`,
          admissionNumber: inv.student.admissionNumber,
          className: `${inv.student.section.classLevel.name}-${inv.student.section.name}`,
          items: inv.items.map((it) => ({ name: it.feeHead.name, amount: Number(it.amount) })),
          payments: inv.payments.map((p) => ({
            receiptNumber: p.receiptNumber,
            amount: Number(p.amount),
            paymentMethod: p.paymentMethod,
            transactionRef: p.transactionRef,
            paidAt: p.paidAt.toISOString(),
          })),
        }))}
      />
    </div>
  );
}
