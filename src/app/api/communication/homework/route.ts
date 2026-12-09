import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const hwSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(3),
  description: z.string().min(3),
  dueDate: z.string(),
  attachmentUrl: z.string().optional(),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);

    const homeworks = await prisma.homework.findMany({
      where: { schoolId },
      include: {
        section: { include: { classLevel: true } },
        subject: true,
        teacher: { include: { user: { select: { name: true } } } },
      },
      orderBy: { dueDate: "asc" },
    });

    return NextResponse.json({ homeworks });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = hwSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const staff = await prisma.staffProfile.findFirst({
      where: { schoolId, userId: session.userId },
    });
    const section = await prisma.section.findFirst({
      where: { id: parsed.data.sectionId, schoolId },
    });
    if (!staff || !section) {
      return NextResponse.json({ error: "Staff or Section not found" }, { status: 404 });
    }

    const hw = await prisma.homework.create({
      data: {
        schoolId,
        academicYearId: section.academicYearId,
        sectionId: section.id,
        subjectId: parsed.data.subjectId,
        teacherId: staff.id,
        title: parsed.data.title,
        description: parsed.data.description,
        attachmentUrls: parsed.data.attachmentUrl ? [parsed.data.attachmentUrl] : [],
        dueDate: new Date(parsed.data.dueDate),
      },
    });

    return NextResponse.json({ homework: hw }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to post homework" }, { status: 400 });
  }
}
