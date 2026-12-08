import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { studentIds, targetSectionId } = await req.json();

    if (!Array.isArray(studentIds) || studentIds.length === 0 || !targetSectionId) {
      return NextResponse.json({ error: "studentIds and targetSectionId required" }, { status: 400 });
    }

    const targetSection = await prisma.section.findFirst({
      where: { id: targetSectionId, schoolId },
    });
    if (!targetSection) {
      return NextResponse.json({ error: "Target section not found" }, { status: 404 });
    }

    const maxRollAgg = await prisma.studentProfile.aggregate({
      where: { schoolId, sectionId: targetSection.id },
      _max: { rollNumber: true },
    });
    let nextRoll = (maxRollAgg._max.rollNumber ?? 0) + 1;

    await prisma.$transaction(async (tx) => {
      for (const sid of studentIds) {
        await tx.studentProfile.updateMany({
          where: { id: sid, schoolId },
          data: {
            sectionId: targetSection.id,
            academicYearId: targetSection.academicYearId,
            rollNumber: nextRoll++,
          },
        });
      }
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "BATCH_PROMOTION",
      entityId: targetSection.id,
      newData: { promotedCount: studentIds.length, targetSectionId },
    });

    return NextResponse.json({ promotedCount: studentIds.length });
  } catch {
    return NextResponse.json({ error: "Batch promotion failed" }, { status: 400 });
  }
}
