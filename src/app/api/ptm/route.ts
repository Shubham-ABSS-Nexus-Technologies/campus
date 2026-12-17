import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { date, startTime, endTime, meetingMode, meetingLink } = await req.json();

    if (!date || !startTime || !endTime) {
      return NextResponse.json({ error: "Date, startTime, and endTime are required." }, { status: 400 });
    }

    const slot = await prisma.ptmSlot.create({
      data: {
        schoolId,
        teacherId: session.userId,
        date: new Date(date),
        startTime: String(startTime),
        endTime: String(endTime),
        meetingMode: String(meetingMode || "IN_PERSON"),
        meetingLink: meetingLink ? String(meetingLink).trim() : null,
        status: "AVAILABLE",
      },
    });

    return NextResponse.json({ slot }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to publish PTM slot" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { slotId, studentId } = await req.json();

    const updated = await prisma.ptmSlot.updateMany({
      where: { id: String(slotId), schoolId, status: "AVAILABLE" },
      data: {
        status: "BOOKED",
        bookedByParentId: session.userId,
        studentId: studentId ? String(studentId) : null,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Slot is no longer available." }, { status: 409 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to book slot" }, { status: 400 });
  }
}
