import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { computeMonthlyScheduleEstimates } from "@/lib/fee-schedule";
import { assertTenantId, prisma } from "@/lib/prisma";
import { isModuleEnabledForTenant } from "@/lib/plan-config";
import { ParentFeesClient } from "@/components/modules/ParentFeesClient";

export default async function ParentFeesPage() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const parent = await prisma.parentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: {
      children: {
        include: {
          student: {
            include: {
              academicYear: true,
              section: { include: { classLevel: true } },
              hostelAllocations: { select: { id: true }, take: 1 },
              transport: { include: { route: { select: { isActive: true, monthlyFee: true } } } },
            },
          },
        },
      },
    },
  });
  const childIds = parent?.children.map((c) => c.studentId) ?? [];

  const [school, invoices, structures, concessions] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        name: true,
        institutionType: true,
        subscriptionPlan: true,
        enabledModules: true,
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
    prisma.feeStructure.findMany({
      where: { schoolId },
      include: { feeHead: { select: { name: true } } },
    }),
    prisma.feeConcession.findMany({
      where: { schoolId, studentId: { in: childIds } },
    }),
  ]);

  const childSchedules = (parent?.children ?? []).map(({ student }) => {
    const isHostel = student.hostelAllocations.length > 0;
    const hasBusRoute = !isHostel && Boolean(student.transport?.route?.isActive);
    const transMonthly =
      hasBusRoute && student.transport
        ? Number(student.transport.monthlyFee ?? student.transport.route.monthlyFee ?? 0)
        : 0;
    const childEst = computeMonthlyScheduleEstimates({
      academicYearStart: student.academicYear.startDate.toISOString(),
      admissionDate: student.admissionDate.toISOString(),
      rules: structures
        .filter((s) => s.academicYearId === student.academicYearId && s.classLevelId === student.section.classLevelId)
        .map((s) => ({
          feeHeadName: s.feeHead.name,
          amount: Number(s.amount),
          frequency: s.frequency,
        })),
      isHostelResident: isHostel,
      hasBusRoute,
      transportMonthlyFee: transMonthly,
      concessions: concessions.filter((x) => x.studentId === student.id),
    });

    return {
      studentId: student.id,
      studentLabel: `${student.firstName} ${student.lastName} (${student.section.classLevel.name}-${student.section.name})`,
      academicYearName: student.academicYear.name,
      academicYearStart: student.academicYear.startDate.toISOString(),
      admissionDate: student.admissionDate.toISOString(),
      expectedMonthlyFee: childEst.expectedMonthlyBase,
      expectedByMonthKey: childEst.expectedByMonthKey,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Fee Payment &amp; Monthly Fee Schedule</h1>
        <p className="text-sm text-slate-500">
          Track month-by-month paid &amp; unpaid fees from your ward&apos;s joining month and download official paid receipts.
        </p>
      </div>
      <ParentFeesClient
        isCollege={school?.institutionType === "COLLEGE"}
        onlinePaymentsEnabled={isModuleEnabledForTenant(school, "ONLINE_PAYMENTS")}
        schoolName={school?.name ?? session.schoolName ?? "CampusCore School"}
        childSchedules={childSchedules}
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
          studentId: inv.studentId,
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
