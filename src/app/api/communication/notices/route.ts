import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

const noticeSchema = z.object({
  title: z.string().trim().min(3),
  content: z.string().trim().min(5),
  isPinned: z.boolean().optional(),
  targetRoles: z.array(z.nativeEnum(Role)).optional(),
  targetSectionId: z.string().optional().nullable(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 50,
      maxLimit: 200,
    });
    const where = { schoolId };
    const [total, notices] = await Promise.all([
      prisma.notice.count({ where }),
      prisma.notice.findMany({
        where,
        include: {
          publishedBy: { select: { name: true, role: true } },
          targetSection: { include: { classLevel: { select: { name: true } } } },
        },
        orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
        skip,
        take: limit,
      }),
    ]);
    return NextResponse.json({
      notices,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = noticeSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const requestedRoles = parsed.data.targetRoles?.length
      ? parsed.data.targetRoles
      : [Role.STUDENT, Role.PARENT];

    const allowedRoles =
      session.role === Role.TEACHER
        ? requestedRoles.filter((r) => r === Role.STUDENT || r === Role.PARENT)
        : requestedRoles;

    const audience = allowedRoles.length > 0 ? allowedRoles : [Role.STUDENT, Role.PARENT];

    let validSectionId: string | null = null;
    if (parsed.data.targetSectionId) {
      const sec = await prisma.section.findFirst({
        where: { id: parsed.data.targetSectionId, schoolId },
        select: { id: true },
      });
      if (!sec) {
        return NextResponse.json({ error: "Selected target section not found." }, { status: 404 });
      }
      validSectionId = sec.id;
    }

    const notice = await prisma.notice.create({
      data: {
        schoolId,
        title: parsed.data.title,
        content: parsed.data.content,
        audience,
        targetSectionId: validSectionId,
        isPinned: Boolean(parsed.data.isPinned),
        publishedById: session.userId,
      },
    });

    return NextResponse.json({ notice, message: "Announcement published." }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to publish notice" }, { status: 400 });
  }
}
