import { NextRequest, NextResponse } from "next/server";
import { DiscountType, Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const concessionSchema = z
  .object({
    studentId: z.string().min(1),
    title: z.string().trim().min(2).max(120),
    discountType: z.nativeEnum(DiscountType),
    discountValue: z.coerce.number().positive().max(1_000_000),
    academicYear: z.string().trim().min(4).max(20).optional().default("2026-27"),
  })
  .refine(
    (d) => (d.discountType === DiscountType.PERCENTAGE ? d.discountValue <= 100 : true),
    { message: "Percentage scholarship cannot exceed 100%.", path: ["discountValue"] }
  );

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
    const parsed = concessionSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Valid student, title, and discount value are required." },
        { status: 400 }
      );
    }

    const d = parsed.data;

    // Cross-tenant IDOR protection: verify student belongs strictly to this schoolId
    const student = await prisma.studentProfile.findFirst({
      where: { id: d.studentId, schoolId },
      select: { id: true, firstName: true, lastName: true, admissionNumber: true },
    });
    if (!student) {
      return NextResponse.json({ error: "Student not found in this school." }, { status: 404 });
    }

    const concession = await prisma.feeConcession.create({
      data: {
        schoolId,
        studentId: student.id,
        title: d.title,
        discountType: d.discountType,
        discountValue: d.discountValue,
        academicYear: d.academicYear,
        approvedById: session.userId,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_CONCESSION",
      entityId: concession.id,
      newData: {
        studentId: student.id,
        admissionNumber: student.admissionNumber,
        title: d.title,
        discountType: d.discountType,
        discountValue: d.discountValue,
      },
    });

    return NextResponse.json({ concession }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to assign concession" }, { status: 400 });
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
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing concession id" }, { status: 400 });

    const existing = await prisma.feeConcession.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Concession not found" }, { status: 404 });
    }

    await prisma.feeConcession.deleteMany({ where: { id, schoolId } });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "DELETE",
      entityType: "FEE_CONCESSION",
      entityId: existing.id,
      previousData: {
        studentId: existing.studentId,
        title: existing.title,
        discountType: existing.discountType,
        discountValue: existing.discountValue,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete concession" }, { status: 400 });
  }
}
