import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const createInvoiceSchema = z.object({
  studentId: z.string().min(1),
  title: z.string().min(3),
  dueDate: z.string(),
  feeHeadId: z.string().optional(),
  baseAmount: z.coerce.number().min(0).optional(),
  discountAmount: z.coerce.number().min(0).default(0),
  autoApplyScholarship: z.boolean().optional().default(false),
  items: z
    .array(
      z.object({
        feeHeadId: z.string().min(1),
        amount: z.coerce.number().positive(),
      })
    )
    .optional(),
});

export async function GET() {
  try {
    const session = await requireAuth([Role.ACCOUNTANT, Role.SCHOOL_ADMIN, Role.PARENT, Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);

    let studentIdsFilter: string[] | undefined;
    if (session.role === Role.PARENT) {
      const parent = await prisma.parentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        include: { children: true },
      });
      studentIdsFilter = parent?.children.map((c) => c.studentId) ?? [];
    } else if (session.role === Role.STUDENT) {
      const stu = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
      });
      studentIdsFilter = stu ? [stu.id] : [];
    }

    const invoices = await prisma.feeInvoice.findMany({
      where: {
        schoolId,
        ...(studentIdsFilter ? { studentId: { in: studentIdsFilter } } : {}),
      },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        items: { include: { feeHead: true } },
        payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "desc" } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ invoices });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = createInvoiceSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const student = await prisma.studentProfile.findFirst({
      where: { id: d.studentId, schoolId },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found" }, { status: 404 });
    }

    const lineItems =
      d.items && d.items.length > 0
        ? d.items
        : d.feeHeadId && d.baseAmount && d.baseAmount > 0
        ? [{ feeHeadId: d.feeHeadId, amount: d.baseAmount }]
        : [];

    if (lineItems.length === 0) {
      return NextResponse.json({ error: "Select at least one fee head and valid amount." }, { status: 400 });
    }

    const baseAmount = lineItems.reduce((sum, item) => sum + item.amount, 0);
    let finalDiscount = d.discountAmount;

    if (d.autoApplyScholarship && finalDiscount === 0) {
      const concessions = await prisma.feeConcession.findMany({
        where: { schoolId, studentId: student.id },
      });
      let calc = 0;
      for (const c of concessions) {
        if (c.discountType === "PERCENTAGE") {
          calc += (baseAmount * Math.min(100, Math.max(0, c.discountValue))) / 100;
        } else {
          calc += Math.max(0, c.discountValue);
        }
      }
      finalDiscount = Math.min(baseAmount, Math.round(calc * 100) / 100);
    }

    const count = await prisma.feeInvoice.count({ where: { schoolId } });
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;
    const totalAmount = Math.max(baseAmount - finalDiscount, 0);

    const invoice = await prisma.feeInvoice.create({
      data: {
        schoolId,
        academicYearId: student.academicYearId,
        studentId: student.id,
        invoiceNumber,
        title: d.title,
        dueDate: new Date(d.dueDate),
        baseAmount,
        discountAmount: finalDiscount,
        totalAmount,
        status: totalAmount === 0 ? InvoiceStatus.PAID : InvoiceStatus.PENDING,
        items: {
          create: lineItems.map((item) => ({
            schoolId,
            feeHeadId: item.feeHeadId,
            amount: item.amount,
          })),
        },
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_INVOICE",
      entityId: invoice.id,
      newData: { invoiceNumber, totalAmount },
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create invoice" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { invoiceId, action, reason } = await req.json();

    const existing = await prisma.feeInvoice.findFirst({
      where: { id: invoiceId, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (action === "WAIVE") {
      const updated = await prisma.feeInvoice.update({
        where: { id: existing.id },
        data: { status: InvoiceStatus.WAIVED },
      });

      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "OVERRIDE",
        entityType: "FEE_INVOICE",
        entityId: existing.id,
        previousData: { status: existing.status },
        newData: { status: InvoiceStatus.WAIVED },
        reason: reason ?? "Manual fee waiver",
      });

      return NextResponse.json({ invoice: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update invoice" }, { status: 400 });
  }
}
