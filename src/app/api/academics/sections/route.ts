import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const sectionSchema = z.object({
  academicYearId: z.string().min(1),
  classLevelId: z.string().min(1),
  name: z.string().min(1).max(10),
  capacity: z.coerce.number().int().min(1).max(120).default(40),
  classTeacherId: z.string().optional().nullable(),
});

export async function GET() {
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

    return NextResponse.json({ sections, classLevels, staff });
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

    const section = await prisma.section.create({
      data: {
        schoolId,
        academicYearId: parsed.data.academicYearId,
        classLevelId: parsed.data.classLevelId,
        name: parsed.data.name.toUpperCase(),
        capacity: parsed.data.capacity,
        classTeacherId: parsed.data.classTeacherId || null,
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
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await prisma.section.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete section" }, { status: 400 });
  }
}
