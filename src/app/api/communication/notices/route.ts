import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const noticeSchema = z.object({
  title: z.string().min(3),
  content: z.string().min(5),
  isPinned: z.boolean().optional(),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const notices = await prisma.notice.findMany({
      where: { schoolId },
      include: { publishedBy: { select: { name: true, role: true } } },
      orderBy: [{ isPinned: "desc" }, { publishedAt: "desc" }],
    });
    return NextResponse.json({ notices });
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

    const notice = await prisma.notice.create({
      data: {
        schoolId,
        title: parsed.data.title,
        content: parsed.data.content,
        isPinned: Boolean(parsed.data.isPinned),
        publishedById: session.userId,
      },
    });

    return NextResponse.json({ notice }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to publish notice" }, { status: 400 });
  }
}
