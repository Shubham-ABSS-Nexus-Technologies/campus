import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertParentOwnsStudent } from "@/lib/guardian-access";
import { assertTenantId, prisma } from "@/lib/prisma";

const bookPtmSlotSchema = z.object({
  slotId: z.string().trim().min(1, "slotId is required").max(64),
  studentId: z.union([z.string().trim().max(64), z.null()]).optional(),
});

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
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to publish PTM slot" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);

    const parsed = bookPtmSlotSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid PTM booking payload." }, { status: 400 });
    }

    const { slotId } = parsed.data;
    const cleanStudentId =
      parsed.data.studentId && parsed.data.studentId.length > 0 ? parsed.data.studentId : null;

    if (cleanStudentId) {
      if (session.role === Role.PARENT) {
        const ownership = await assertParentOwnsStudent(schoolId, session.userId, cleanStudentId);
        if (!ownership.ok) {
          return NextResponse.json({ error: ownership.error }, { status: ownership.status });
        }
      } else {
        const studentInSchool = await prisma.studentProfile.findFirst({
          where: { id: cleanStudentId, schoolId },
          select: { id: true },
        });
        if (!studentInSchool) {
          return NextResponse.json({ error: "Forbidden" }, { status: 403 });
        }
      }
    }

    const updated = await prisma.ptmSlot.updateMany({
      where: { id: slotId, schoolId, status: "AVAILABLE" },
      data: {
        status: "BOOKED",
        bookedByParentId: session.userId,
        studentId: cleanStudentId,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Slot is no longer available." }, { status: 409 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to book slot" }, { status: 400 });
  }
}
