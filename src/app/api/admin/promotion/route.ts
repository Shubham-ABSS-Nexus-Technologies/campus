import { NextRequest, NextResponse } from "next/server";
import { Role, StudentStatus } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { studentIds, targetSectionId } = await req.json();

    if (!Array.isArray(studentIds) || studentIds.length === 0 || !targetSectionId) {
      return NextResponse.json({ error: "studentIds and targetSectionId required." }, { status: 400 });
    }

    if (targetSectionId === "GRADUATE_TO_ALUMNI") {
      const students = await prisma.studentProfile.findMany({
        where: { id: { in: studentIds }, schoolId },
        include: { section: { include: { classLevel: true } } },
      });

      const gradYear = new Date().getFullYear();

      await prisma.$transaction(async (tx) => {
        for (const s of students) {
          await tx.studentProfile.update({
            where: { id: s.id },
            data: { status: StudentStatus.ALUMNI },
          });
          if (s.userId) {
            await tx.user.update({
              where: { id: s.userId },
              data: { isAlumni: true },
            });
            await tx.alumniProfile.upsert({
              where: { userId: s.userId },
              update: {
                graduationYear: gradYear,
                lastClassOrProgram: `${s.section.classLevel.name} - ${s.section.name}`,
              },
              create: {
                schoolId,
                userId: s.userId,
                graduationYear: gradYear,
                lastClassOrProgram: `${s.section.classLevel.name} - ${s.section.name}`,
              },
            });
          }
        }
      });

      void logAudit({
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "STUDENTS_PROMOTED",
        entityId: schoolId,
        newData: { mode: "GRADUATE_TO_ALUMNI", count: students.length },
      });

      return NextResponse.json({ ok: true, count: students.length, mode: "GRADUATED" });
    }

    const targetSection = await prisma.section.findFirst({
      where: { id: String(targetSectionId), schoolId },
    });
    if (!targetSection) {
      return NextResponse.json({ error: "Target section not found." }, { status: 404 });
    }

    const maxRollAgg = await prisma.studentProfile.aggregate({
      where: { schoolId, sectionId: targetSection.id },
      _max: { rollNumber: true },
    });
    let nextRoll = (maxRollAgg._max.rollNumber ?? 0) + 1;

    await prisma.$transaction(async (tx) => {
      for (const sid of studentIds) {
        await tx.studentProfile.updateMany({
          where: { id: String(sid), schoolId },
          data: {
            sectionId: targetSection.id,
            academicYearId: targetSection.academicYearId,
            rollNumber: nextRoll++,
          },
        });
      }
    });

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "STUDENTS_PROMOTED",
      entityId: targetSection.id,
      newData: { count: studentIds.length, targetSectionId },
    });

    return NextResponse.json({ ok: true, count: studentIds.length, mode: "PROMOTED" });
  } catch {
    return NextResponse.json({ error: "Promotion failed" }, { status: 400 });
  }
}
