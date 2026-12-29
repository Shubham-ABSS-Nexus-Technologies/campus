import { prisma } from "@/lib/prisma";
import { computeMonthlyScheduleEstimates } from "@/lib/fee-schedule";
import { getStudentContext } from "@/lib/student-context";
import { isModuleEnabledForTenant } from "@/lib/plan-config";
import { StudentFeesClient } from "@/components/student/StudentFeesClient";

export default async function StudentFeesPage() {
  const { schoolId, school, student, flags } = await getStudentContext();

  const [schoolBillMeta, invoices, payments, structures, concessions] = await Promise.all([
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
    student
      ? prisma.feeStructure.findMany({
          where: {
            schoolId,
            academicYearId: student.academicYearId,
            classLevelId: student.section.classLevelId,
          },
          include: { feeHead: { select: { name: true } } },
        })
      : [],
    student
      ? prisma.feeConcession.findMany({ where: { schoolId, studentId: student.id } })
      : [],
  ]);

  const isHostel = (student?.hostelAllocations?.length ?? 0) > 0;
  const hasBusRoute = !isHostel && Boolean(student?.transport?.route?.isActive);
  const transportMonthly =
    hasBusRoute && student?.transport
      ? Number(student.transport.monthlyFee ?? student.transport.route.monthlyFee ?? 0)
      : 0;
  const stuEstimate = computeMonthlyScheduleEstimates({
    academicYearStart: (student?.section.academicYear.startDate ?? new Date("2026-04-01")).toISOString(),
    admissionDate: (student?.admissionDate ?? new Date("2026-04-01")).toISOString(),
    rules: structures.map((s) => ({
      feeHeadName: s.feeHead.name,
      amount: Number(s.amount),
      frequency: s.frequency,
    })),
    isHostelResident: isHostel,
    hasBusRoute,
    transportMonthlyFee: transportMonthly,
    transportRouteName: student?.transport?.route?.routeName ?? null,
    concessions,
  });

  return (
    <StudentFeesClient
      isCollege={flags.institutionType === "COLLEGE"}
      onlinePaymentsEnabled={isModuleEnabledForTenant(school, "ONLINE_PAYMENTS")}
      schoolName={schoolBillMeta?.name ?? school.name}
      studentName={student ? `${student.firstName} ${student.lastName}` : "Student"}
      admissionNumber={student?.admissionNumber ?? "N/A"}
      className={student ? `${student.section.classLevel.name}-${student.section.name}` : "N/A"}
      academicYearName={student?.section.academicYear.name ?? "2026-2027"}
      academicYearStart={(student?.section.academicYear.startDate ?? new Date("2026-04-01")).toISOString()}
      admissionDate={(student?.admissionDate ?? new Date("2026-04-01")).toISOString()}
      expectedMonthlyFee={stuEstimate.expectedMonthlyBase}
      expectedByMonthKey={stuEstimate.expectedByMonthKey}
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
