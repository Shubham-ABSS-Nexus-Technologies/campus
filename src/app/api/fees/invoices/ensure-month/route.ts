import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { ensureMonthInvoiceForStudent, generateScheduleInvoices } from "@/lib/fee-billing";

const schema = z.object({
  studentId: z.string().optional(),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  action: z.enum(["SINGLE_MONTH", "ALL_DUE"]).optional().default("SINGLE_MONTH"),
  billingCycle: z.enum(["MONTHLY_12", "SEMESTER_6"]).optional().default("MONTHLY_12"),
  semesterHalf: z.coerce.number().int().min(1).max(2).optional().default(1),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    let targetStudentId = parsed.data.studentId;

    if (session.role === Role.STUDENT) {
      const stu = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        select: { id: true },
      });
      if (!stu) return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
      targetStudentId = stu.id;
    } else if (session.role === Role.PARENT) {
      const parent = await prisma.parentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        include: { children: { select: { studentId: true } } },
      });
      const allowedIds = parent?.children.map((c) => c.studentId) ?? [];
      if (!targetStudentId || !allowedIds.includes(targetStudentId)) {
        return NextResponse.json({ error: "Forbidden for this student" }, { status: 403 });
      }
    } else if (
      session.role !== Role.ACCOUNTANT &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "fees.collect")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (!targetStudentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }

    if (parsed.data.action === "ALL_DUE") {
      const stu = await prisma.studentProfile.findFirst({
        where: { id: targetStudentId, schoolId },
        select: { academicYearId: true },
      });
      if (!stu) return NextResponse.json({ error: "Student not found" }, { status: 404 });

      await generateScheduleInvoices({
        schoolId,
        academicYearId: stu.academicYearId,
        studentId: targetStudentId,
        billingCycle: parsed.data.billingCycle,
        semesterHalf: parsed.data.semesterHalf === 2 ? 2 : 1,
        includeTransport: true,
        applyScholarships: true,
        includeAnnualOnJoinMonth: true,
      });

      const pendingInvoices = await prisma.feeInvoice.findMany({
        where: { schoolId, studentId: targetStudentId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
        include: {
          student: { include: { section: { include: { classLevel: true } } } },
          items: { include: { feeHead: true } },
        },
        orderBy: { dueDate: "asc" },
      });

      return NextResponse.json({
        invoices: pendingInvoices.map((inv) => ({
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
        })),
      });
    }

    if (!parsed.data.monthKey) {
      return NextResponse.json({ error: "monthKey is required" }, { status: 400 });
    }

    const { invoice } = await ensureMonthInvoiceForStudent({
      schoolId,
      studentId: targetStudentId,
      monthKey: parsed.data.monthKey,
    });

    return NextResponse.json({
      invoice: {
        id: invoice.id,
        studentId: invoice.studentId,
        invoiceNumber: invoice.invoiceNumber,
        title: invoice.title,
        dueDate: invoice.dueDate.toISOString().slice(0, 10),
        baseAmount: Number(invoice.baseAmount),
        discountAmount: Number(invoice.discountAmount),
        lateFeeAmount: Number(invoice.lateFeeAmount),
        totalAmount: Number(invoice.totalAmount),
        paidAmount: Number(invoice.paidAmount),
        status: invoice.status,
        studentName: `${invoice.student.firstName} ${invoice.student.lastName}`,
        admissionNumber: invoice.student.admissionNumber,
        className: `${invoice.student.section.classLevel.name}-${invoice.student.section.name}`,
        items: invoice.items.map((it) => ({ name: it.feeHead.name, amount: Number(it.amount) })),
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not prepare month fee invoice." },
      { status: 400 }
    );
  }
}
