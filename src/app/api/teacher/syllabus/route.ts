import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { sectionId, subjectName, title } = (await req.json()) as {
      sectionId?: string;
      subjectName?: string;
      title?: string;
    };

    if (!sectionId || !subjectName || !title?.trim()) {
      return NextResponse.json({ error: "sectionId, subjectName, and title are required" }, { status: 400 });
    }

    const topic = await prisma.syllabusTopic.create({
      data: {
        schoolId,
        sectionId,
        subjectName,
        title: title.trim(),
        isCompleted: false,
      },
    });

    return NextResponse.json({ topic }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to add syllabus topic" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { id, isCompleted } = (await req.json()) as { id?: string; isCompleted?: boolean };

    if (!id) {
      return NextResponse.json({ error: "Topic id is required" }, { status: 400 });
    }

    await prisma.syllabusTopic.updateMany({
      where: { id, schoolId },
      data: { isCompleted: Boolean(isCompleted) },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update syllabus topic" }, { status: 400 });
  }
}
