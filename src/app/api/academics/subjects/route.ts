import { NextRequest, NextResponse } from "next/server";
import { Role, SubjectType } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { jsonWithEtag, PRIVATE_ETAG_CACHE_CONTROL } from "@/lib/http-cache";

const subjectSchema = z.object({
  name: z.string().min(2),
  code: z.string().min(2),
  type: z.nativeEnum(SubjectType).default(SubjectType.CORE),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const subjects = await prisma.subject.findMany({
      where: { schoolId },
      orderBy: { name: "asc" },
    });
    return jsonWithEtag(
      req,
      { subjects },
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
    const parsed = subjectSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const subject = await prisma.subject.create({
      data: {
        schoolId,
        name: parsed.data.name,
        code: parsed.data.code.toUpperCase(),
        type: parsed.data.type,
      },
    });
    return NextResponse.json({ subject }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Subject code already exists" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await prisma.subject.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete subject" }, { status: 400 });
  }
}
