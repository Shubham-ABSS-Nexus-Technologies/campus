import { NextRequest, NextResponse } from "next/server";
import { ExpenseCategory, Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const expenseSchema = z.object({
  title: z.string().trim().min(2).max(160),
  category: z.nativeEnum(ExpenseCategory),
  amount: z.coerce.number().positive().max(100_000_000),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Valid YYYY-MM-DD date required"),
  vendor: z.string().trim().max(120).optional(),
  remarks: z.string().trim().max(300).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "expenses.manage", {
      allowHomeRoles: [Role.SCHOOL_ADMIN, Role.ACCOUNTANT],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PAYROLL");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = expenseSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense details." },
        { status: 400 }
      );
    }

    const parsedDate = new Date(parsed.data.expenseDate);
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Invalid expense date." }, { status: 400 });
    }

    const expense = await prisma.schoolExpense.create({
      data: {
        schoolId,
        title: parsed.data.title,
        category: parsed.data.category,
        amount: parsed.data.amount,
        expenseDate: parsedDate,
        vendor: parsed.data.vendor || undefined,
        remarks: parsed.data.remarks || undefined,
        recordedById: session.userId,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "SCHOOL_EXPENSE",
      entityId: expense.id,
      newData: {
        title: expense.title,
        category: expense.category,
        amount: Number(expense.amount),
        vendor: expense.vendor ?? null,
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to record expense" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "expenses.manage", {
      allowHomeRoles: [Role.SCHOOL_ADMIN, Role.ACCOUNTANT],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PAYROLL");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing expense id" }, { status: 400 });
    }

    const existing = await prisma.schoolExpense.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Expense entry not found." }, { status: 404 });
    }

    await prisma.schoolExpense.delete({ where: { id: existing.id } });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "DELETE",
      entityType: "SCHOOL_EXPENSE",
      entityId: existing.id,
      previousData: {
        title: existing.title,
        category: existing.category,
        amount: Number(existing.amount),
        vendor: existing.vendor ?? null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete expense" }, { status: 400 });
  }
}
