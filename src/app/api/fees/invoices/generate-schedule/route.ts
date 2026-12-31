import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId } from "@/lib/prisma";
import { generateScheduleInvoices } from "@/lib/fee-billing";
import { recordAuditLog } from "@/lib/audit";

const schema = z.object({
  academicYearId: z.string().min(1),
  classLevelId: z.string().optional(),
  studentId: z.string().optional(),
  billingCycle: z.enum(["MONTHLY_12", "SEMESTER_6"]).default("MONTHLY_12"),
  semesterHalf: z.coerce.number().int().min(1).max(2).optional().default(1),
  includeTransport: z.boolean().optional().default(true),
  applyScholarships: z.boolean().optional().default(true),
  includeAnnualOnJoinMonth: z.boolean().optional().default(true),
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
      return NextResponse.json({ error: "Invalid schedule billing request." }, { status: 400 });
    }

    const d = parsed.data;
    if (!d.studentId && !d.classLevelId) {
      return NextResponse.json({ error: "Select either a student or a class." }, { status: 400 });
    }

    const result = await generateScheduleInvoices({
      schoolId,
      academicYearId: d.academicYearId,
      classLevelId: d.classLevelId,
      studentId: d.studentId,
      billingCycle: d.billingCycle,
      semesterHalf: d.semesterHalf === 2 ? 2 : 1,
      includeTransport: d.includeTransport,
      applyScholarships: d.applyScholarships,
      includeAnnualOnJoinMonth: d.includeAnnualOnJoinMonth,
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "MONTHLY_SCHEDULE_INVOICES",
      entityId: d.studentId ?? d.classLevelId ?? "ALL",
      newData: {
        billingCycle: d.billingCycle,
        semesterHalf: d.semesterHalf,
        ...result,
      },
    });

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    console.error("Generate schedule invoices error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate monthly fee schedule." },
      { status: 500 }
    );
  }
}
