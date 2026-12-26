import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const bellSchema = z.object({
  periodsPerDay: z.coerce.number().int().min(4).max(9),
  startTime: z.string().regex(/^\d{2}:\d{2}$/),
  periodMinutes: z.coerce.number().int().min(25).max(90),
  lunchAfterPeriod: z.coerce.number().int().min(1).max(8),
  lunchDurationMinutes: z.coerce.number().int().min(0).max(120),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (!session || session.role !== Role.SCHOOL_ADMIN) {
      return NextResponse.json({ error: "Forbidden: School Admin only." }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = bellSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid timetable bell configuration." }, { status: 400 });
    }

    const d = parsed.data;
    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: {
        timetablePeriodsPerDay: d.periodsPerDay,
        timetableStartTime: d.startTime,
        timetablePeriodMinutes: d.periodMinutes,
        lunchAfterPeriod: d.lunchAfterPeriod,
        lunchDurationMinutes: d.lunchDurationMinutes,
      },
      select: {
        timetablePeriodsPerDay: true,
        timetableStartTime: true,
        timetablePeriodMinutes: true,
        lunchAfterPeriod: true,
        lunchDurationMinutes: true,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "TIMETABLE_BELL_CONFIG",
      entityId: schoolId,
      newData: d,
    });

    return NextResponse.json({ bellConfig: updated });
  } catch (err) {
    console.error("Bell config save error:", err);
    return NextResponse.json({ error: "Failed to save bell timing." }, { status: 500 });
  }
}
