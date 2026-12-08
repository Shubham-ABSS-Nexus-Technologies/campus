import { NextRequest, NextResponse } from "next/server";
import { DayOfWeek, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const slotSchema = z.object({
  academicYearId: z.string().min(1),
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  teacherId: z.string().min(1),
  dayOfWeek: z.nativeEnum(DayOfWeek),
  periodNumber: z.coerce.number().int().min(1).max(10),
  startTime: z.string().min(4),
  endTime: z.string().min(4),
  room: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const sectionId = req.nextUrl.searchParams.get("sectionId");

    const slots = await prisma.timetableSlot.findMany({
      where: {
        schoolId,
        ...(sectionId ? { sectionId } : {}),
      },
      include: {
        section: { include: { classLevel: true } },
        subject: true,
        teacher: { include: { user: { select: { name: true } } } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
    });
    return NextResponse.json({ slots });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = slotSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    // Teacher double-booking (clash) prevention
    const teacherClash = await prisma.timetableSlot.findFirst({
      where: {
        schoolId,
        teacherId: parsed.data.teacherId,
        dayOfWeek: parsed.data.dayOfWeek,
        periodNumber: parsed.data.periodNumber,
      },
      include: { section: { include: { classLevel: true } } },
    });
    if (teacherClash) {
      return NextResponse.json(
        {
          error: `Teacher double-booking clash: already assigned to ${teacherClash.section.classLevel.name}-${teacherClash.section.name} on ${parsed.data.dayOfWeek} P${parsed.data.periodNumber}.`,
        },
        { status: 409 }
      );
    }

    const slot = await prisma.timetableSlot.create({
      data: { schoolId, ...parsed.data },
    });
    return NextResponse.json({ slot }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Timetable slot conflict for this section/day/period" },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
    await prisma.timetableSlot.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete slot" }, { status: 400 });
  }
}
