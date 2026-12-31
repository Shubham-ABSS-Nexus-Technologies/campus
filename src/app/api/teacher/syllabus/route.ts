import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { canTeacherAccessSection, getTeacherAccessScope } from "@/lib/security";

const createTopicSchema = z.object({
  sectionId: z.string().trim().min(1),
  subjectName: z.string().trim().min(1).max(120),
  title: z.string().trim().min(1).max(200),
});

const patchTopicSchema = z.object({
  id: z.string().trim().min(1),
  isCompleted: z.boolean().optional(),
});

async function findTopicInScope(schoolId: string, userId: string, role: Role, topicId: string) {
  const existing = await prisma.syllabusTopic.findFirst({
    where: { id: topicId, schoolId },
    select: { id: true, sectionId: true },
  });
  if (!existing) {
    return null;
  }
  if (role !== Role.SCHOOL_ADMIN) {
    const scope = await getTeacherAccessScope(schoolId, userId);
    if (!canTeacherAccessSection(scope, existing.sectionId)) {
      return null;
    }
  }
  return existing;
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = createTopicSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "sectionId, subjectName, and title are required" }, { status: 400 });
    }

    const { sectionId, subjectName, title } = parsed.data;
    const section = await prisma.section.findFirst({
      where: { id: sectionId, schoolId },
      select: { id: true },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    if (session.role !== Role.SCHOOL_ADMIN) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      if (!canTeacherAccessSection(scope, section.id)) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const topic = await prisma.syllabusTopic.create({
      data: {
        schoolId,
        sectionId: section.id,
        subjectName,
        title,
        isCompleted: false,
      },
    });

    return NextResponse.json({ topic }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to add syllabus topic" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = patchTopicSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json({ error: "Topic id is required" }, { status: 400 });
    }

    const existing = await findTopicInScope(schoolId, session.userId, session.role, parsed.data.id);
    if (!existing) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    await prisma.syllabusTopic.updateMany({
      where: { id: existing.id, schoolId },
      data: { isCompleted: Boolean(parsed.data.isCompleted) },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to update syllabus topic" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
    if (!id) {
      return NextResponse.json({ error: "Topic id is required" }, { status: 400 });
    }

    const existing = await findTopicInScope(schoolId, session.userId, session.role, id);
    if (!existing) {
      return NextResponse.json({ error: "Topic not found" }, { status: 404 });
    }

    await prisma.syllabusTopic.deleteMany({
      where: { id: existing.id, schoolId },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to delete syllabus topic" }, { status: 400 });
  }
}
