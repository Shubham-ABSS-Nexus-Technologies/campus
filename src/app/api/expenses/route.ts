import { NextRequest, NextResponse } from "next/server";
import { ExpenseCategory, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const expenseSchema = z.object({
  title: z.string().min(2),
  category: z.nativeEnum(ExpenseCategory),
  amount: z.coerce.number().positive(),
  expenseDate: z.string(),
  vendor: z.string().optional(),
  remarks: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = expenseSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const expense = await prisma.schoolExpense.create({
      data: {
        schoolId,
        title: parsed.data.title,
        category: parsed.data.category,
        amount: parsed.data.amount,
        expenseDate: new Date(parsed.data.expenseDate),
        vendor: parsed.data.vendor,
        remarks: parsed.data.remarks,
        recordedById: session.userId,
      },
    });

    return NextResponse.json({ expense }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to record expense" }, { status: 400 });
  }
}
