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

  const [school, invoices] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        name: true,
        logoUrl: true,
        address: true,
        phone: true,
        affiliationNo: true,
        receiptTemplateUrl: true,
        receiptHeaderText: true,
        receiptFooterText: true,
        receiptLayoutMode: true,
      },
    }),
    prisma.feeInvoice.findMany({
      where: { schoolId, studentId: { in: childIds } },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        items: { include: { feeHead: true } },
        payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fee Payment &amp; Official Receipts</h1>
        <p className="text-sm text-slate-500">
          Pay pending school fees via UPI/Card and download printable PDF receipts (only paid receipts can be printed).
        </p>
      </div>
      <ParentFeesClient
        schoolName={school?.name ?? session.schoolName ?? "CampusCore School"}
        billFormat={{
          templateUrl: school?.receiptTemplateUrl ?? null,
          headerText: school?.receiptHeaderText ?? null,
          footerText: school?.receiptFooterText ?? null,
          layoutMode: school?.receiptLayoutMode ?? "CAMPUSCORE_DEFAULT",
          logoUrl: school?.logoUrl ?? null,
          address: school?.address ?? null,
          phone: school?.phone ?? null,
          affiliationNo: school?.affiliationNo ?? null,
        }}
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
