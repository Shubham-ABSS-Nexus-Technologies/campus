import { NextRequest, NextResponse } from "next/server";
import { FeeFrequency, Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const structureSchema = z.object({
  academicYearId: z.string().min(1),
  classLevelId: z.string().min(1),
  feeHeadId: z.string().min(1),
  amount: z.coerce.number().positive(),
  frequency: z.nativeEnum(FeeFrequency).default(FeeFrequency.QUARTERLY),
  dueDayOfMonth: z.coerce.number().int().min(1).max(28).default(10),
  lateFeePerDay: z.coerce.number().min(0).default(50),
  maxLateFee: z.coerce.number().min(0).default(1000),
});

export async function GET() {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const schoolId = assertTenantId(session.schoolId);

    const [structures, feeHeads, classLevels, years] = await Promise.all([
      prisma.feeStructure.findMany({
        where: { schoolId },
        include: { classLevel: true, feeHead: true, academicYear: true },
        orderBy: [{ classLevel: { displayOrder: "asc" } }],
      }),
      prisma.feeHead.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
      prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
      prisma.academicYear.findMany({ where: { schoolId }, orderBy: { startDate: "desc" } }),
    ]);

    return NextResponse.json({ structures, feeHeads, classLevels, years });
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
    const parsed = structureSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const structure = await prisma.feeStructure.upsert({
      where: {
        schoolId_academicYearId_classLevelId_feeHeadId: {
          schoolId,
          academicYearId: parsed.data.academicYearId,
          classLevelId: parsed.data.classLevelId,
          feeHeadId: parsed.data.feeHeadId,
        },
      },
      update: {
        amount: parsed.data.amount,
        frequency: parsed.data.frequency,
        dueDayOfMonth: parsed.data.dueDayOfMonth,
        lateFeePerDay: parsed.data.lateFeePerDay,
        maxLateFee: parsed.data.maxLateFee,
      },
      create: { schoolId, ...parsed.data },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "FEE_STRUCTURE",
      entityId: structure.id,
      newData: parsed.data,
    });

    return NextResponse.json({ structure }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save fee structure" }, { status: 400 });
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
    if (!id) return NextResponse.json({ error: "Missing structure id" }, { status: 400 });

    const existing = await prisma.feeStructure.findFirst({
      where: { id, schoolId },
      select: { id: true, classLevelId: true, feeHeadId: true, amount: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Fee structure not found" }, { status: 404 });
    }

    await prisma.feeStructure.delete({ where: { id: existing.id } });
    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "DELETE",
      entityType: "FEE_STRUCTURE",
      entityId: existing.id,
      previousData: {
        classLevelId: existing.classLevelId,
        feeHeadId: existing.feeHeadId,
        amount: Number(existing.amount),
      },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete fee structure" }, { status: 400 });
  }
}
