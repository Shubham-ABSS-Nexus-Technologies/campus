import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentFeesClient } from "@/components/student/StudentFeesClient";

export default async function StudentFeesPage() {
  const { schoolId, student, flags } = await getStudentContext();

  const [invoices, payments] = await Promise.all([
    student
      ? prisma.feeInvoice.findMany({
          where: { schoolId, studentId: student.id },
          orderBy: { dueDate: "desc" },
        })
      : [],
    student
      ? prisma.feePayment.findMany({
          where: { schoolId, invoice: { studentId: student.id }, status: "SUCCESS" },
          include: { invoice: { select: { invoiceNumber: true, title: true } } },
          orderBy: { paidAt: "desc" },
        })
      : [],
  ]);

  return (
    <StudentFeesClient
      isCollege={flags.institutionType === "COLLEGE"}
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
        amount: Number(p.amount),
        method: p.paymentMethod,
        paidAt: p.paidAt.toISOString(),
        invoiceTitle: p.invoice.title || p.invoice.invoiceNumber,
      }))}
    />
  );
}
