import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession, requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { verifyPassword } from "@/lib/password";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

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

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.ACCOUNTANT, Role.SCHOOL_ADMIN, Role.PARENT, Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "FEES");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 100,
      maxLimit: 500,
    });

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

    const where = {
      schoolId,
      ...(studentIdsFilter ? { studentId: { in: studentIdsFilter } } : {}),
    };

    const [total, invoices] = await Promise.all([
      prisma.feeInvoice.count({ where }),
      prisma.feeInvoice.findMany({
        where,
        include: {
          student: { include: { section: { include: { classLevel: true } } } },
          items: { include: { feeHead: true } },
          payments: { where: { status: "SUCCESS" }, orderBy: { paidAt: "desc" } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      invoices,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
      allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "FEES");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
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

    const yearPrefix = `INV-${new Date().getFullYear()}-`;
    const [latestInv, count] = await Promise.all([
      prisma.feeInvoice.findFirst({
        where: { schoolId, invoiceNumber: { startsWith: yearPrefix } },
        orderBy: { invoiceNumber: "desc" },
        select: { invoiceNumber: true },
      }),
      prisma.feeInvoice.count({ where: { schoolId } }),
    ]);
    const latestSeqStr = latestInv?.invoiceNumber.replace(yearPrefix, "");
    const latestSeqNum = latestSeqStr && /^\d+$/.test(latestSeqStr) ? parseInt(latestSeqStr, 10) : 0;
    const invoiceNumber = `${yearPrefix}${String(Math.max(latestSeqNum, count) + 1).padStart(5, "0")}`;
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
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
      allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "FEES");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { invoiceId, action, reason, confirmText, password } = await req.json();

    const existing = await prisma.feeInvoice.findFirst({
      where: { id: invoiceId, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (action === "WAIVE") {
      if (existing.status === InvoiceStatus.PAID || existing.status === InvoiceStatus.WAIVED) {
        return NextResponse.json(
          { error: "Paid or already waived invoices cannot be waived." },
          { status: 400 }
        );
      }

      const trimmedReason = typeof reason === "string" ? reason.trim() : "";
      if (trimmedReason.length < 5) {
        return NextResponse.json(
          { error: "Please enter a clear waiver reason (at least 5 characters)." },
          { status: 400 }
        );
      }

      if (typeof confirmText !== "string" || confirmText.trim().toUpperCase() !== "WAIVE") {
        return NextResponse.json(
          { error: 'Please type "WAIVE" to confirm this fee waiver.' },
          { status: 400 }
        );
      }

      if (typeof password !== "string" || password.length === 0) {
        return NextResponse.json(
          { error: "Your account password is required to authorize a fee waiver." },
          { status: 400 }
        );
      }

      const actor = await prisma.user.findUnique({
        where: { id: session.userId },
        select: { id: true, email: true, passwordHash: true, isActive: true },
      });
      if (!actor || !actor.isActive) {
        return NextResponse.json({ error: "Account is inactive or not found." }, { status: 403 });
      }

      const passwordOk = await verifyPassword(password, actor.passwordHash);
      if (!passwordOk) {
        return NextResponse.json(
          { error: "Incorrect account password. Fee waiver authorization denied." },
          { status: 403 }
        );
      }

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
        previousData: { status: existing.status, paidAmount: existing.paidAmount },
        newData: {
          status: InvoiceStatus.WAIVED,
          authorizedBy: actor.email,
          waivedBalance: Number(existing.totalAmount) - Number(existing.paidAmount),
        },
        reason: trimmedReason,
      });

      return NextResponse.json({ invoice: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update invoice" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
      allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "FEES");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing invoice id" }, { status: 400 });
    }

    const existing = await prisma.feeInvoice.findFirst({
      where: { id, schoolId },
      include: {
        payments: { where: { status: "SUCCESS" }, select: { id: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (Number(existing.paidAmount) > 0 || existing.payments.length > 0) {
      return NextResponse.json(
        { error: "Paid ya partially paid invoice delete nahi ho sakta. Pehle payment receipt reverse karein." },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.feeInvoiceItem.deleteMany({ where: { invoiceId: existing.id, schoolId } });
      await tx.feePayment.deleteMany({ where: { invoiceId: existing.id, schoolId } });
      await tx.feeInvoice.delete({ where: { id: existing.id } });
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "DELETE",
      entityType: "FEE_INVOICE",
      entityId: existing.id,
      previousData: {
        invoiceNumber: existing.invoiceNumber,
        title: existing.title,
        totalAmount: Number(existing.totalAmount),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Delete unpaid invoice error:", err);
    return NextResponse.json({ error: "Failed to delete unpaid invoice" }, { status: 500 });
  }
}
