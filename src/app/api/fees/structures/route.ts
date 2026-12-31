import { NextRequest, NextResponse } from "next/server";
import { FeeFrequency, Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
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
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = structureSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { academicYearId, classLevelId, feeHeadId, amount, frequency, dueDayOfMonth, lateFeePerDay, maxLateFee } =
      parsed.data;

    const [academicYear, feeHead] = await Promise.all([
      prisma.academicYear.findFirst({ where: { id: academicYearId, schoolId }, select: { id: true } }),
      prisma.feeHead.findFirst({ where: { id: feeHeadId, schoolId }, select: { id: true, name: true } }),
    ]);
    if (!academicYear) {
      return NextResponse.json({ error: "Academic year not found" }, { status: 404 });
    }
    if (!feeHead) {
      return NextResponse.json({ error: "Fee category not found" }, { status: 404 });
    }

    if (classLevelId === "ALL") {
      const classLevels = await prisma.classLevel.findMany({
        where: { schoolId },
        orderBy: { displayOrder: "asc" },
        select: { id: true },
      });
      if (classLevels.length === 0) {
        return NextResponse.json(
          { error: "No classes found. Create classes first before applying a common fee." },
          { status: 400 }
        );
      }

      const structures = await prisma.$transaction(
        classLevels.map((cls) =>
          prisma.feeStructure.upsert({
            where: {
              schoolId_academicYearId_classLevelId_feeHeadId: {
                schoolId,
                academicYearId,
                classLevelId: cls.id,
                feeHeadId,
              },
            },
            update: { amount, frequency, dueDayOfMonth, lateFeePerDay, maxLateFee },
            create: {
              schoolId,
              academicYearId,
              classLevelId: cls.id,
              feeHeadId,
              amount,
              frequency,
              dueDayOfMonth,
              lateFeePerDay,
              maxLateFee,
            },
            include: {
              classLevel: { select: { name: true } },
              feeHead: { select: { name: true } },
            },
          })
        )
      );

      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "FEE_STRUCTURE",
        entityId: structures[0].id,
        newData: { ...parsed.data, appliedClassCount: structures.length },
      });

      return NextResponse.json(
        { structure: structures[0], structures, appliedCount: structures.length },
        { status: 201 }
      );
    }

    const classLevel = await prisma.classLevel.findFirst({
      where: { id: classLevelId, schoolId },
      select: { id: true },
    });
    if (!classLevel) {
      return NextResponse.json({ error: "Class level not found" }, { status: 404 });
    }

    const structure = await prisma.feeStructure.upsert({
      where: {
        schoolId_academicYearId_classLevelId_feeHeadId: {
          schoolId,
          academicYearId,
          classLevelId,
          feeHeadId,
        },
      },
      update: { amount, frequency, dueDayOfMonth, lateFeePerDay, maxLateFee },
      create: {
        schoolId,
        academicYearId,
        classLevelId,
        feeHeadId,
        amount,
        frequency,
        dueDayOfMonth,
        lateFeePerDay,
        maxLateFee,
      },
      include: {
        classLevel: { select: { name: true } },
        feeHead: { select: { name: true } },
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "FEE_STRUCTURE",
      entityId: structure.id,
      newData: parsed.data,
    });

    return NextResponse.json({ structure, structures: [structure], appliedCount: 1 }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save fee structure" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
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
