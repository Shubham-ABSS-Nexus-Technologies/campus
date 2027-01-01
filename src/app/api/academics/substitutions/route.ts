import { NextRequest, NextResponse } from "next/server";
import { DayOfWeek, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { cuidOrIdSchema, parseValidatedJson } from "@/lib/validation";

const substitutionSchema = z.object({
  timetableSlotId: cuidOrIdSchema,
  date: z
    .string()
    .trim()
    .min(1)
    .max(40)
    .refine((v) => !Number.isNaN(Date.parse(v)), { message: "Invalid date" }),
  originalTeacherId: cuidOrIdSchema,
  substituteTeacherId: cuidOrIdSchema,
  reason: z.string().trim().max(200).optional().nullable(),
});

const JS_DAY_TO_ENUM: Record<number, DayOfWeek | null> = {
  0: null,
  1: DayOfWeek.MONDAY,
  2: DayOfWeek.TUESDAY,
  3: DayOfWeek.WEDNESDAY,
  4: DayOfWeek.THURSDAY,
  5: DayOfWeek.FRIDAY,
  6: DayOfWeek.SATURDAY,
};

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const dateStr = req.nextUrl.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);
    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);

    const dayEnum = JS_DAY_TO_ENUM[targetDate.getDay()] ?? DayOfWeek.MONDAY;

    const [absentStaff, allSlotsOnDay, existingSubs, allTeachers] = await Promise.all([
      prisma.staffAttendance.findMany({
        where: { schoolId, date: targetDate, status: "ABSENT" },
        include: { staff: { include: { user: { select: { name: true } } } } },
      }),
      prisma.timetableSlot.findMany({
        where: { schoolId, dayOfWeek: dayEnum },
        include: {
          section: { include: { classLevel: true } },
          subject: true,
          teacher: { include: { user: { select: { name: true } } } },
        },
      }),
      prisma.teacherSubstitution.findMany({
        where: { schoolId, date: targetDate },
        include: {
          substituteTeacher: { include: { user: { select: { name: true } } } },
        },
      }),
      prisma.staffProfile.findMany({
        where: { schoolId, user: { role: Role.TEACHER, isActive: true } },
        include: { user: { select: { name: true } } },
      }),
    ]);

    const absentIds = new Set(absentStaff.map((a) => a.staffId));
    const affectedSlots = allSlotsOnDay.filter((sl) => absentIds.has(sl.teacherId));
    const subMap = new Map(existingSubs.map((s) => [s.timetableSlotId, s]));

    const result = affectedSlots.map((slot) => {
      const busyTeacherIds = new Set(
        allSlotsOnDay.filter((s) => s.periodNumber === slot.periodNumber).map((s) => s.teacherId)
      );
      const freeTeachers = allTeachers
        .filter((t) => !absentIds.has(t.id) && !busyTeacherIds.has(t.id))
        .map((t) => ({ id: t.id, name: t.user.name }));

      const currentSub = subMap.get(slot.id);
      return {
        slotId: slot.id,
        periodNumber: slot.periodNumber,
        time: `${slot.startTime}–${slot.endTime}`,
        className: `${slot.section.classLevel.name}-${slot.section.name}`,
        subjectName: slot.subject.name,
        originalTeacherId: slot.teacherId,
        originalTeacherName: slot.teacher.user.name,
        assignedSubstitute: currentSub
          ? { id: currentSub.substituteTeacherId, name: currentSub.substituteTeacher.user.name }
          : null,
        freeTeachers,
      };
    });

    return NextResponse.json({ date: dateStr, dayOfWeek: dayEnum, affectedSlots: result });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = await parseValidatedJson(req, substitutionSchema);
    if (!parsed.ok) return parsed.response;
    const { timetableSlotId, date, originalTeacherId, substituteTeacherId, reason } = parsed.data;

    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);

    const sub = await prisma.teacherSubstitution.upsert({
      where: {
        schoolId_timetableSlotId_date: {
          schoolId,
          timetableSlotId,
          date: targetDate,
        },
      },
      update: { substituteTeacherId, reason: reason ?? undefined },
      create: {
        schoolId,
        timetableSlotId,
        date: targetDate,
        originalTeacherId,
        substituteTeacherId,
        reason: reason || "Teacher Absent",
      },
    });

    return NextResponse.json({ substitution: sub }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to assign substitution" }, { status: 400 });
  }
}
