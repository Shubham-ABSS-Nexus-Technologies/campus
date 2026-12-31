import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId } from "@/lib/prisma";
import { createFullYearInvoiceForStudent, createFullYearInvoicesBulk } from "@/lib/fee-billing";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  studentId: z.string().min(1).optional(),
  classLevelId: z.string().min(1).optional(),
  academicYearId: z.string().min(1).optional(),
  title: z.string().optional(),
  dueDate: z.string().optional(),
  transportAnnualAmount: z.coerce.number().min(0).optional(),
  includeTransport: z.boolean().optional().default(true),
  applyScholarships: z.boolean().optional().default(true),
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
    const parsed = schema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request" }, { status: 400 });
    }

    const d = parsed.data;
    if (!d.studentId && !d.classLevelId) {
      return NextResponse.json({ error: "Select either a student or a class." }, { status: 400 });
    }

    if (d.studentId) {
      const result = await createFullYearInvoiceForStudent(schoolId, d.studentId, {
        title: d.title,
        dueDate: d.dueDate ? new Date(d.dueDate) : undefined,
        transportAnnualAmount: d.transportAnnualAmount,
        includeTransport: d.includeTransport,
        applyScholarships: d.applyScholarships,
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
        newData: { studentId: d.studentId, totalAmount: Number(result.invoice.totalAmount) },
      });

      return NextResponse.json({ invoice: result.invoice }, { status: 201 });
    }

    const bulk = await createFullYearInvoicesBulk({
      schoolId,
      academicYearId: d.academicYearId,
      classLevelId: d.classLevelId,
      includeTransport: d.includeTransport,
      applyScholarships: d.applyScholarships,
      dueDate: d.dueDate ? new Date(d.dueDate) : undefined,
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "BULK_FULL_YEAR_FEE_INVOICES",
      entityId: d.classLevelId ?? "ALL",
      newData: bulk,
    });

    return NextResponse.json(bulk, { status: 201 });
  } catch (err) {
    console.error("Full year fee generation error:", err);
    return NextResponse.json({ error: "Failed to generate full-year fee invoice." }, { status: 500 });
  }
}
