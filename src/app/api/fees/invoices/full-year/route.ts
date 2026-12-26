import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId } from "@/lib/prisma";
import { createFullYearInvoiceForStudent } from "@/lib/fee-billing";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  studentId: z.string().min(1),
  title: z.string().optional(),
  dueDate: z.string().optional(),
  transportAnnualAmount: z.coerce.number().min(0).optional(),
  applyScholarships: z.boolean().optional().default(true),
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
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const result = await createFullYearInvoiceForStudent(schoolId, parsed.data.studentId, {
      title: parsed.data.title,
      dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined,
      transportAnnualAmount: parsed.data.transportAnnualAmount,
      applyScholarships: parsed.data.applyScholarships,
    });

    if (!result.created) {
      return NextResponse.json({ error: result.reason }, { status: 400 });
    }

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FULL_YEAR_FEE_INVOICE",
      entityId: result.invoice.id,
      newData: { studentId: parsed.data.studentId, totalAmount: Number(result.invoice.totalAmount) },
    });

    return NextResponse.json({ invoice: result.invoice }, { status: 201 });
  } catch (err) {
    console.error("Full year fee generation error:", err);
    return NextResponse.json({ error: "Failed to generate full-year fee invoice." }, { status: 500 });
  }
}
