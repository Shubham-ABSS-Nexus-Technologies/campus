import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentFeesClient } from "@/components/student/StudentFeesClient";

export default async function StudentFeesPage() {
  const { schoolId, school, student, flags } = await getStudentContext();

  const [schoolBillMeta, invoices, payments] = await Promise.all([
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
    student
      ? prisma.feeInvoice.findMany({
          where: { schoolId, studentId: student.id },
          orderBy: { dueDate: "desc" },
        })
      : [],
    student
      ? prisma.feePayment.findMany({
          where: { schoolId, invoice: { studentId: student.id }, status: "SUCCESS" },
          include: {
            invoice: {
              select: {
                invoiceNumber: true,
                title: true,
                discountAmount: true,
                lateFeeAmount: true,
                items: { include: { feeHead: { select: { name: true } } } },
              },
            },
          },
          orderBy: { paidAt: "desc" },
        })
      : [],
  ]);

  return (
    <StudentFeesClient
      isCollege={flags.institutionType === "COLLEGE"}
      schoolName={schoolBillMeta?.name ?? school.name}
      studentName={student ? `${student.firstName} ${student.lastName}` : "Student"}
      admissionNumber={student?.admissionNumber ?? "N/A"}
      className={student ? `${student.section.classLevel.name}-${student.section.name}` : "N/A"}
      billFormat={{
        templateUrl: schoolBillMeta?.receiptTemplateUrl ?? null,
        headerText: schoolBillMeta?.receiptHeaderText ?? null,
        footerText: schoolBillMeta?.receiptFooterText ?? null,
        layoutMode: schoolBillMeta?.receiptLayoutMode ?? "CAMPUSCORE_DEFAULT",
        logoUrl: schoolBillMeta?.logoUrl ?? school.logoUrl ?? null,
        address: schoolBillMeta?.address ?? null,
        phone: schoolBillMeta?.phone ?? null,
        affiliationNo: schoolBillMeta?.affiliationNo ?? null,
      }}
      invoices={invoices.map((i) => ({
        id: i.id,
        invoiceNo: i.invoiceNumber,
        title: i.title || `Fee Invoice ${i.invoiceNumber}`,
        totalAmount: Number(i.totalAmount),
        paidAmount: Number(i.paidAmount),
        status: i.status,
        dueDate: i.dueDate.toISOString(),
      }))}
      payments={payments.map((p) => ({
        id: p.id,
        receiptNo: p.receiptNumber,
        invoiceNumber: p.invoice.invoiceNumber,
        amount: Number(p.amount),
        method: p.paymentMethod,
        transactionRef: p.transactionRef,
        paidAt: p.paidAt.toISOString(),
        invoiceTitle: p.invoice.title || p.invoice.invoiceNumber,
        discountAmount: Number(p.invoice.discountAmount),
        lateFeeAmount: Number(p.invoice.lateFeeAmount),
        items: p.invoice.items.map((it) => ({ name: it.feeHead.name, amount: Number(it.amount) })),
      }))}
    />
  );
}
