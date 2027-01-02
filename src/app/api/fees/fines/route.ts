import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { runTransactionWithInvoiceNumber } from "@/lib/fee/invoice-number";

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

    const invoice = await runTransactionWithInvoiceNumber(
      prisma,
      schoolId,
      (tx, invoiceNumber) =>
        tx.feeInvoice.create({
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
        }),
      { prefix: "FINE" }
    );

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

export async function PUT(req: NextRequest) {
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
    const body = await req.json().catch(() => ({}));
    const classLevelId = typeof body.classLevelId === "string" ? body.classLevelId : "ALL";
    const academicYearId = typeof body.academicYearId === "string" ? body.academicYearId : undefined;

    const todayMidnight = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

    const [structures, overdueCandidates] = await Promise.all([
      prisma.feeStructure.findMany({
        where: { schoolId, ...(academicYearId ? { academicYearId } : {}) },
        select: { academicYearId: true, classLevelId: true, lateFeePerDay: true, maxLateFee: true },
      }),
      prisma.feeInvoice.findMany({
        where: {
          schoolId,
          ...(academicYearId ? { academicYearId } : {}),
          status: { in: [InvoiceStatus.PENDING, InvoiceStatus.PARTIAL, InvoiceStatus.OVERDUE] },
          dueDate: { lt: todayMidnight },
          ...(classLevelId !== "ALL"
            ? { student: { section: { classLevelId } } }
            : {}),
        },
        include: {
          student: { select: { section: { select: { classLevelId: true } } } },
        },
      }),
    ]);

    const ruleByKey = new Map<string, { perDay: number; maxCap: number }>();
    for (const s of structures) {
      const k = `${s.academicYearId}::${s.classLevelId}`;
      const perDay = Number(s.lateFeePerDay ?? 0);
      const maxCap = Number(s.maxLateFee ?? 0);
      const prev = ruleByKey.get(k);
      if (!prev || perDay > prev.perDay) {
        ruleByKey.set(k, { perDay, maxCap });
      }
    }

    let updatedCount = 0;
    let overdueMarkedCount = 0;
    let totalLateAdded = 0;

    await prisma.$transaction(async (tx) => {
      for (const inv of overdueCandidates) {
        const key = `${inv.academicYearId}::${inv.student.section.classLevelId}`;
        const rule = ruleByKey.get(key);
        const daysLate = Math.max(0, Math.floor((todayMidnight.getTime() - inv.dueDate.getTime()) / 86400000));
        const perDay = rule?.perDay ?? 0;
        const maxCap = rule?.maxCap ?? 0;

        const currentLate = Number(inv.lateFeeAmount);
        const computedLate =
          perDay > 0 && daysLate > 0
            ? Math.round((maxCap > 0 ? Math.min(daysLate * perDay, maxCap) : daysLate * perDay) * 100) / 100
            : currentLate;

        const targetLate = Math.max(currentLate, computedLate);
        const base = Number(inv.baseAmount);
        const disc = Number(inv.discountAmount);
        const paid = Number(inv.paidAmount);
        const newTotal = Math.max(0, Math.round((base - disc + targetLate) * 100) / 100);
        const needsOverdueFlag = inv.status === InvoiceStatus.PENDING;

        if (targetLate > currentLate || needsOverdueFlag) {
          const nextStatus =
            paid >= newTotal
              ? InvoiceStatus.PAID
              : paid > 0
              ? InvoiceStatus.PARTIAL
              : InvoiceStatus.OVERDUE;

          await tx.feeInvoice.update({
            where: { id: inv.id },
            data: {
              lateFeeAmount: targetLate,
              totalAmount: newTotal,
              status: nextStatus,
            },
          });
          updatedCount++;
          if (needsOverdueFlag && nextStatus === InvoiceStatus.OVERDUE) overdueMarkedCount++;
          totalLateAdded += Math.max(0, targetLate - currentLate);
        }
      }
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "AUTO_LATE_FEE_SYNC",
      entityId: classLevelId,
      newData: { updatedCount, overdueMarkedCount, totalLateAdded: Math.round(totalLateAdded * 100) / 100 },
    });

    return NextResponse.json({
      updatedCount,
      overdueMarkedCount,
      totalLateAdded: Math.round(totalLateAdded * 100) / 100,
    });
  } catch (err) {
    console.error("Auto late fee sync error:", err);
    return NextResponse.json({ error: "Failed to sync late fees." }, { status: 500 });
  }
}
