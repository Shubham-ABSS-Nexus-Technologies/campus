import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const imposeFineSchema = z.object({
  studentId: z.string().min(1),
  fineCategory: z.string().trim().min(2).max(80),
  amount: z.coerce.number().positive(),
  reason: z.string().trim().min(3).max(200),
  dueDate: z.string().optional(),
});

const adjustLateFeeSchema = z.object({
  invoiceId: z.string().min(1),
  lateFeeAmount: z.coerce.number().min(0),
  reason: z.string().trim().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json(
        { error: "Forbidden: Only School Admin or Fee Desk / Accountant can impose fines." },
        { status: 403 }
      );
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = imposeFineSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Valid student, fine category, amount, and reason are required." }, { status: 400 });
    }

    const d = parsed.data;
    const student = await prisma.studentProfile.findFirst({
      where: { id: d.studentId, schoolId },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const fineHead = await prisma.feeHead.upsert({
      where: { schoolId_name: { schoolId, name: "Fine & Penalty" } },
      update: {},
      create: { schoolId, name: "Fine & Penalty", description: "Late fee, rule-break, library or damage fine", isOptional: true },
    });

    const count = await prisma.feeInvoice.count({ where: { schoolId } });
    const invoiceNumber = `FINE-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;

    const invoice = await prisma.feeInvoice.create({
      data: {
        schoolId,
        academicYearId: student.academicYearId,
        studentId: student.id,
        invoiceNumber,
        title: `${d.fineCategory} — ${d.reason}`,
        dueDate: d.dueDate ? new Date(d.dueDate) : new Date(),
        baseAmount: d.amount,
        discountAmount: 0,
        lateFeeAmount: d.amount,
        totalAmount: d.amount,
        status: InvoiceStatus.PENDING,
        items: {
          create: {
            schoolId,
            feeHeadId: fineHead.id,
            amount: d.amount,
          },
        },
      },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        items: { include: { feeHead: true } },
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FINE_IMPOSED",
      entityId: invoice.id,
      newData: { studentId: student.id, category: d.fineCategory, amount: d.amount, reason: d.reason },
    });

    return NextResponse.json({ invoice }, { status: 201 });
  } catch (err) {
    console.error("Impose fine error:", err);
    return NextResponse.json({ error: "Failed to impose fine." }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json(
        { error: "Forbidden: Only School Admin or Fee Desk / Accountant can adjust or waive late fees." },
        { status: 403 }
      );
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = adjustLateFeeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid late fee amount." }, { status: 400 });
    }

    const { invoiceId, lateFeeAmount, reason } = parsed.data;
    const inv = await prisma.feeInvoice.findFirst({ where: { id: invoiceId, schoolId } });
    if (!inv) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }
    if (inv.status === InvoiceStatus.WAIVED) {
      return NextResponse.json({ error: "Cannot add late fee to a waived invoice." }, { status: 400 });
    }

    const base = Number(inv.baseAmount);
    const disc = Number(inv.discountAmount);
    const paid = Number(inv.paidAmount);
    const newTotal = Math.max(0, Math.round((base - disc + lateFeeAmount) * 100) / 100);
    const newStatus =
      paid >= newTotal
        ? InvoiceStatus.PAID
        : paid > 0
        ? InvoiceStatus.PARTIAL
        : inv.status === InvoiceStatus.OVERDUE
        ? InvoiceStatus.OVERDUE
        : InvoiceStatus.PENDING;

    const updated = await prisma.feeInvoice.update({
      where: { id: inv.id },
      data: {
        lateFeeAmount,
        totalAmount: newTotal,
        status: newStatus,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "OVERRIDE",
      entityType: "LATE_FEE_ADJUSTED",
      entityId: inv.id,
      previousData: { lateFeeAmount: Number(inv.lateFeeAmount), totalAmount: Number(inv.totalAmount) },
      newData: { lateFeeAmount, totalAmount: newTotal },
      reason: reason || "Manual late fee adjustment by Fee Desk / Admin",
    });

    return NextResponse.json({ invoice: updated });
  } catch (err) {
    console.error("Adjust late fee error:", err);
    return NextResponse.json({ error: "Failed to update late fee." }, { status: 500 });
  }
}
