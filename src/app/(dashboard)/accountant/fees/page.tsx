import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AccountantFeesClient } from "@/components/modules/AccountantFeesClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AccountantFeesPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.ACCOUNTANT && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [structures, feeHeads, classLevels, years, students, invoices, payments] = await Promise.all([
    prisma.feeStructure.findMany({
      where: { schoolId },
      include: { classLevel: true, feeHead: true },
    }),
    prisma.feeHead.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.academicYear.findMany({ where: { schoolId }, orderBy: { startDate: "desc" } }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } } },
      orderBy: { firstName: "asc" },
    }),
    prisma.feeInvoice.findMany({
      where: { schoolId },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        items: { include: { feeHead: true } },
        payments: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.feePayment.findMany({
      where: { schoolId },
      include: { student: true, invoice: true },
      orderBy: { paidAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fee Management &amp; Collection Desk</h1>
          <p className="text-sm text-slate-500">
            Configure fee structures, generate invoices, record Cash/Cheque payments, and view daily collections.
          </p>
        </div>
        <BulkExcelImport type="fees" />
      </div>

      <AccountantFeesClient
        schoolName={session.schoolName ?? "Sunrise Public School"}
        structures={structures.map((s) => ({
          id: s.id,
          className: s.classLevel.name,
          feeHeadName: s.feeHead.name,
          amount: Number(s.amount),
          frequency: s.frequency,
          lateFeePerDay: Number(s.lateFeePerDay),
        }))}
        feeHeads={feeHeads}
        classLevels={classLevels}
        years={years}
        students={students.map((st) => ({
          id: st.id,
          label: `${st.firstName} ${st.lastName} (${st.section.classLevel.name}-${st.section.name})`,
        }))}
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
        }))}
        initialPayments={payments.map((p) => ({
          id: p.id,
          receiptNumber: p.receiptNumber,
          studentName: `${p.student.firstName} ${p.student.lastName}`,
          amount: Number(p.amount),
          paymentMethod: p.paymentMethod,
          paidAt: p.paidAt.toISOString(),
          invoiceTitle: p.invoice.title,
        }))}
      />
    </div>
  );
}
