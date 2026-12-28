import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AccountantFeesClient } from "@/components/modules/AccountantFeesClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AccountantFeesPage() {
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

  const [school, structures, feeHeads, classLevels, years, students, concessions, invoices, payments] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        name: true,
        institutionType: true,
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
    prisma.feeStructure.findMany({
      where: { schoolId },
      include: { classLevel: true, feeHead: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { feeHead: { name: "asc" } }],
    }),
    prisma.feeHead.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.academicYear.findMany({ where: { schoolId }, orderBy: { startDate: "desc" } }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: {
        section: { include: { classLevel: true } },
        user: { select: { phone: true, email: true } },
        hostelAllocations: { select: { id: true }, take: 1 },
        transport: { include: { route: { select: { routeName: true, monthlyFee: true } } } },
      },
      orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { firstName: "asc" }],
    }),
    prisma.feeConcession.findMany({
      where: { schoolId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.feeInvoice.findMany({
      where: { schoolId },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        items: { include: { feeHead: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.feePayment.findMany({
      where: { schoolId, status: "SUCCESS" },
      include: {
        student: { select: { firstName: true, lastName: true } },
        invoice: {
          select: {
            invoiceNumber: true,
            title: true,
            items: { include: { feeHead: { select: { name: true } } } },
          },
        },
        collectedBy: { select: { name: true } },
      },
      orderBy: { paidAt: "desc" },
      take: 150,
    }),
  ]);

  const stuNameMap = new Map(
    students.map((s) => [s.id, `${s.firstName} ${s.lastName} (${s.section.classLevel.name}-${s.section.name})`])
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Fee Management &amp; Collection Desk</h1>
          <p className="text-sm text-slate-500">
            Configure class-wise fees, manage scholarships (%), generate bulk bills, search any student, and collect fees via UPI / Cash / Cheque.
          </p>
        </div>
        <BulkExcelImport type="fees" />
      </div>

      <AccountantFeesClient
        isCollege={school?.institutionType === "COLLEGE"}
        schoolName={school?.name ?? session.schoolName ?? "CampusCore School"}
        billFormat={{
          templateUrl: school?.receiptTemplateUrl ?? null,
          headerText: school?.receiptHeaderText ?? null,
          footerText: school?.receiptFooterText ?? null,
          layoutMode: school?.receiptLayoutMode ?? "HEADER_BANNER",
          logoUrl: school?.logoUrl ?? null,
          address: school?.address ?? null,
          phone: school?.phone ?? null,
          affiliationNo: school?.affiliationNo ?? null,
        }}
        structures={structures.map((s) => ({
          id: s.id,
          classLevelId: s.classLevelId,
          className: s.classLevel.name,
          feeHeadId: s.feeHeadId,
          feeHeadName: s.feeHead.name,
          amount: Number(s.amount),
          frequency: s.frequency,
          lateFeePerDay: Number(s.lateFeePerDay),
        }))}
        feeHeads={feeHeads.map((f) => ({
          id: f.id,
          name: f.name,
          description: f.description ?? "",
          isOptional: f.isOptional,
        }))}
        classLevels={classLevels.map((c) => ({ id: c.id, name: c.name }))}
        years={years.map((y) => ({
          id: y.id,
          name: y.name,
          isCurrent: y.isCurrent,
          startDate: y.startDate.toISOString(),
        }))}
        students={students.map((st) => ({
          id: st.id,
          label: `${st.firstName} ${st.lastName} (${st.section.classLevel.name}-${st.section.name}) · ${st.admissionNumber}`,
          fullName: `${st.firstName} ${st.lastName}`,
          admissionNumber: st.admissionNumber,
          rollNumber: st.rollNumber,
          classLevelId: st.section.classLevelId,
          className: `${st.section.classLevel.name}-${st.section.name}`,
          admissionDate: st.admissionDate.toISOString(),
          phone: st.user.phone || st.user.email,
          isHostelResident: st.hostelAllocations.length > 0,
          transportRouteName: st.hostelAllocations.length === 0 ? st.transport?.route?.routeName ?? null : null,
          transportStopName: st.hostelAllocations.length === 0 ? st.transport?.stopName ?? null : null,
          transportMonthlyFee:
            st.hostelAllocations.length === 0 && st.transport
              ? Number(st.transport.monthlyFee ?? st.transport.route.monthlyFee ?? 0)
              : 0,
        }))}
        initialConcessions={concessions.map((c) => ({
          id: c.id,
          studentId: c.studentId,
          studentName: stuNameMap.get(c.studentId) ?? "Student",
          title: c.title,
          discountType: c.discountType,
          discountValue: c.discountValue,
          academicYear: c.academicYear,
        }))}
        initialInvoices={invoices.map((inv) => ({
          id: inv.id,
          studentId: inv.studentId,
          invoiceNumber: inv.invoiceNumber,
          title: inv.title,
          dueDate: inv.dueDate.toISOString().slice(0, 10),
          baseAmount: Number(inv.baseAmount),
          discountAmount: Number(inv.discountAmount),
          lateFeeAmount: Number(inv.lateFeeAmount),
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
          studentId: p.studentId,
          invoiceId: p.invoiceId,
          receiptNumber: p.receiptNumber,
          studentName: `${p.student.firstName} ${p.student.lastName}`,
          amount: Number(p.amount),
          paymentMethod: p.paymentMethod,
          transactionRef: p.transactionRef,
          chequeNumber: p.chequeNumber,
          chequeBank: p.chequeBank,
          remarks: p.remarks,
          paidAt: p.paidAt.toISOString(),
          invoiceNumber: p.invoice.invoiceNumber,
          invoiceTitle: p.invoice.title,
          collectorName: p.collectedBy?.name ?? "Online / Auto",
          feeItems: p.invoice.items.map((it) => it.feeHead.name),
        }))}
      />
    </div>
  );
}
