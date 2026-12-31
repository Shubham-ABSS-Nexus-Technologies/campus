import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { logAudit } from "@/lib/audit";
import { assertTenantId, prisma } from "@/lib/prisma";
import { jsonWithEtag, PRIVATE_ETAG_CACHE_CONTROL } from "@/lib/http-cache";

const sectionSchema = z.object({
  academicYearId: z.string().min(1),
  classLevelId: z.string().min(1),
  name: z.string().min(1).max(10),
  capacity: z.coerce.number().int().min(1).max(120).default(40),
  classTeacherId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const [sections, classLevels, staff] = await Promise.all([
      prisma.section.findMany({
        where: { schoolId },
        include: {
          classLevel: true,
          academicYear: true,
          classTeacher: { include: { user: { select: { name: true } } } },
          _count: { select: { students: true } },
        },
        orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
      }),
      prisma.classLevel.findMany({
        where: { schoolId },
        orderBy: { displayOrder: "asc" },
      }),
      prisma.staffProfile.findMany({
        where: { schoolId },
        include: { user: { select: { name: true } } },
      }),
    ]);

    return jsonWithEtag(
      req,
      { sections, classLevels, staff },
      { cacheControl: PRIVATE_ETAG_CACHE_CONTROL, vary: "Cookie, Accept-Encoding" }
    );
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = sectionSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const [year, cls, teacher] = await Promise.all([
      prisma.academicYear.findFirst({
        where: { id: parsed.data.academicYearId, schoolId },
        select: { id: true },
      }),
      prisma.classLevel.findFirst({
        where: { id: parsed.data.classLevelId, schoolId },
        select: { id: true },
      }),
      parsed.data.classTeacherId
        ? prisma.staffProfile.findFirst({
            where: { id: parsed.data.classTeacherId, schoolId },
            select: { id: true },
          })
        : Promise.resolve(null),
    ]);

    if (!year || !cls || (parsed.data.classTeacherId && !teacher)) {
      return NextResponse.json(
        { error: "Academic year, class level, or teacher not found in this institution." },
        { status: 403 }
      );
    }

    const section = await prisma.section.create({
      data: {
        schoolId,
        academicYearId: year.id,
        classLevelId: cls.id,
        name: parsed.data.name.toUpperCase(),
        capacity: parsed.data.capacity,
        classTeacherId: teacher ? teacher.id : null,
      },
    });
    return NextResponse.json({ section }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Section already exists or invalid data" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json().catch(() => ({}));
    const id = String(req.nextUrl.searchParams.get("id") ?? body.id ?? "").trim();
    const confirmText = typeof body.confirmText === "string" ? body.confirmText.trim().toUpperCase() : "";
    const password = typeof body.password === "string" ? body.password : "";

    if (!id) {
      return NextResponse.json({ error: "Missing section id." }, { status: 400 });
    }

    const existing = await prisma.section.findFirst({
      where: { id, schoolId },
      include: {
        classLevel: { select: { name: true } },
        _count: { select: { students: true, attendanceRecords: true, timetableSlots: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Class section not found." }, { status: 404 });
    }

    if (existing._count.students > 0) {
      return NextResponse.json(
        {
          error: `Cannot delete "${existing.classLevel.name} - ${existing.name}" because ${existing._count.students} student(s) are currently enrolled. Please promote or transfer all students first.`,
        },
        { status: 409 }
      );
    }

    if (confirmText !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm deleting this class section.' },
        { status: 400 }
      );
    }

    if (!password) {
      return NextResponse.json(
        { error: "Your Admin account password is required to delete a class section." },
        { status: 400 }
      );
    }

    const actor = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { email: true, passwordHash: true, isActive: true },
    });
    if (!actor || !actor.isActive) {
      return NextResponse.json({ error: "Account is inactive or not found." }, { status: 403 });
    }
    const passwordOk = await verifyPassword(password, actor.passwordHash);
    if (!passwordOk) {
      return NextResponse.json(
        { error: "Incorrect Admin password. Class deletion denied." },
        { status: 403 }
      );
    }

    await prisma.section.delete({ where: { id: existing.id } });

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "DELETE",
      entityType: "CLASS_SECTION",
      entityId: existing.id,
      previousData: {
        className: `${existing.classLevel.name} - ${existing.name}`,
        attendanceRecords: existing._count.attendanceRecords,
        timetableSlots: existing._count.timetableSlots,
      },
      reason: `Authorized deletion by ${actor.email}`,
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete section" }, { status: 400 });
  }
}
