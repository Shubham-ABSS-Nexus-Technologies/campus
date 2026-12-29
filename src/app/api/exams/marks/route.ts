import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { calculateCbseGrade } from "@/lib/grading";
import { recordAuditLog } from "@/lib/audit";
import { getTeacherAccessScope } from "@/lib/security";

const marksEntrySchema = z.object({
  examScheduleId: z.string().min(1),
  entries: z.array(
    z.object({
      studentId: z.string().min(1),
      theoryMarks: z.coerce.number().min(0),
      practicalMarks: z.coerce.number().min(0),
      isAbsent: z.boolean().default(false),
      teacherRemarks: z.string().optional(),
    })
  ),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "EXAMS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const examScheduleId = req.nextUrl.searchParams.get("examScheduleId");
    if (!examScheduleId) {
      return NextResponse.json({ error: "examScheduleId required" }, { status: 400 });
    }

    const schedule = await prisma.examSchedule.findFirst({
      where: { id: examScheduleId, schoolId },
      include: { classLevel: true, subject: true },
    });
    if (!schedule) {
      return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
    }
    if (session.role === Role.TEACHER) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      const allowed =
        scope.classTeacherClassLevelIds.has(schedule.classLevelId) ||
        (scope.assignedClassLevelIds.has(schedule.classLevelId) &&
          scope.assignedSubjectIds.has(schedule.subjectId));
      if (!allowed) {
        return NextResponse.json(
          { error: "Forbidden: You can only view marks for classes or subjects you teach." },
          { status: 403 }
        );
      }
    }

    const [students, existingMarks] = await Promise.all([
      prisma.studentProfile.findMany({
        where: {
          schoolId,
          status: "ACTIVE",
          section: { classLevelId: schedule.classLevelId },
        },
        include: { section: true },
        orderBy: [{ section: { name: "asc" } }, { rollNumber: "asc" }],
      }),
      prisma.examMark.findMany({
        where: { schoolId, examScheduleId },
      }),
    ]);

    const markMap = new Map(existingMarks.map((m) => [m.studentId, m]));
    const rows = students.map((s) => {
      const m = markMap.get(s.id);
      return {
        studentId: s.id,
        name: `${s.firstName} ${s.lastName}`,
        rollNumber: s.rollNumber,
        sectionName: s.section.name,
        theoryMarks: m?.theoryMarks ? Number(m.theoryMarks) : 0,
        practicalMarks: m?.practicalMarks ? Number(m.practicalMarks) : 0,
        totalMarks: m?.totalMarks ? Number(m.totalMarks) : 0,
        grade: m?.grade ?? "",
        isAbsent: m?.isAbsent ?? false,
        teacherRemarks: m?.teacherRemarks ?? "",
      };
    });

    return NextResponse.json({ schedule, rows });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "EXAMS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = marksEntrySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const schedule = await prisma.examSchedule.findFirst({
      where: { id: parsed.data.examScheduleId, schoolId },
    });
    if (!schedule) {
      return NextResponse.json({ error: "Schedule not found" }, { status: 404 });
    }
    if (session.role === Role.TEACHER) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      const allowed =
        scope.classTeacherClassLevelIds.has(schedule.classLevelId) ||
        (scope.assignedClassLevelIds.has(schedule.classLevelId) &&
          scope.assignedSubjectIds.has(schedule.subjectId));
      if (!allowed) {
        return NextResponse.json(
          { error: "Forbidden: You can only enter marks for classes or subjects assigned to you." },
          { status: 403 }
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      for (const e of parsed.data.entries) {
        const total = e.isAbsent ? 0 : e.theoryMarks + e.practicalMarks;
        const pct = schedule.maxMarks > 0 ? (total / schedule.maxMarks) * 100 : 0;
        const grade = e.isAbsent ? "AB" : calculateCbseGrade(pct);

        await tx.examMark.upsert({
          where: {
            schoolId_examScheduleId_studentId: {
              schoolId,
              examScheduleId: schedule.id,
              studentId: e.studentId,
            },
          },
          update: {
            theoryMarks: e.theoryMarks,
            practicalMarks: e.practicalMarks,
            totalMarks: total,
            grade,
            isAbsent: e.isAbsent,
            teacherRemarks: e.teacherRemarks,
            updatedById: session.userId,
          },
          create: {
            schoolId,
            examScheduleId: schedule.id,
            studentId: e.studentId,
            theoryMarks: e.theoryMarks,
            practicalMarks: e.practicalMarks,
            totalMarks: total,
            grade,
            isAbsent: e.isAbsent,
            teacherRemarks: e.teacherRemarks,
            enteredById: session.userId,
          },
        });
      }
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "EXAM_MARK_BATCH",
      entityId: schedule.id,
      newData: { count: parsed.data.entries.length },
    });

    return NextResponse.json({ ok: true, count: parsed.data.entries.length });
  } catch (err) {
    console.error("Marks POST error:", err);
    return NextResponse.json({ error: "Failed to save marks" }, { status: 500 });
  }
}
