import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { ensureMonthInvoiceForStudent, generateScheduleInvoices } from "@/lib/fee-billing";

const schema = z.object({
  studentId: z.string().optional(),
  monthKey: z.string().regex(/^\d{4}-\d{2}$/).optional(),
  monthKeys: z.array(z.string().regex(/^\d{4}-\d{2}$/)).optional(),
  action: z.enum(["SINGLE_MONTH", "SELECTED_MONTHS", "ALL_DUE"]).optional().default("SINGLE_MONTH"),
  billingCycle: z.enum(["MONTHLY_12", "SEMESTER_6"]).optional().default("MONTHLY_12"),
  semesterHalf: z.coerce.number().int().min(1).max(2).optional().default(1),
});

function formatInvoiceDto(inv: {
  id: string;
  studentId: string;
  invoiceNumber: string;
  title: string;
  dueDate: Date;
  baseAmount: unknown;
  discountAmount: unknown;
  lateFeeAmount: unknown;
  totalAmount: unknown;
  paidAmount: unknown;
  status: string;
  student: { firstName: string; lastName: string; admissionNumber: string; section: { name: string; classLevel: { name: string } } };
  items: Array<{ feeHead: { name: string }; amount: unknown }>;
}) {
  return {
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
  };
}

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
      if (session.homeSchoolId && session.homeSchoolId !== schoolId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const stu = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        select: { id: true },
      });
      if (!stu) return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
      targetStudentId = stu.id;
    } else if (session.role === Role.PARENT) {
      if (session.homeSchoolId && session.homeSchoolId !== schoolId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const parent = await prisma.parentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        include: { children: { select: { studentId: true } } },
      });
      const allowedIds = parent?.children.map((c) => c.studentId) ?? [];
      if (!targetStudentId || !allowedIds.includes(targetStudentId)) {
        return NextResponse.json({ error: "Forbidden for this student" }, { status: 403 });
      }
    } else {
      const branchCheck = assertBranchPermission(session, schoolId, "fees.collect", {
        allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
      });
      if (!branchCheck.ok) {
        return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
      }
    }

    if (!targetStudentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }

    if (parsed.data.action === "SELECTED_MONTHS") {
      const keys = parsed.data.monthKeys ?? [];
      if (keys.length === 0) {
        return NextResponse.json({ error: "Select at least one due month." }, { status: 400 });
      }
      const uniqueMap = new Map<string, ReturnType<typeof formatInvoiceDto>>();
      for (const mk of keys) {
        const { invoice } = await ensureMonthInvoiceForStudent({
          schoolId,
          studentId: targetStudentId,
          monthKey: mk,
        });
        const dto = formatInvoiceDto(invoice);
        if (dto.status !== "PAID" && dto.status !== "WAIVED" && dto.totalAmount - dto.paidAmount > 0) {
          uniqueMap.set(dto.id, dto);
        }
      }
      return NextResponse.json({ invoices: Array.from(uniqueMap.values()) });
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
        invoices: pendingInvoices.map(formatInvoiceDto),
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

    return NextResponse.json({ invoice: formatInvoiceDto(invoice) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not prepare month fee invoice." },
      { status: 400 }
    );
  }
}
