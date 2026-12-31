import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { jsonWithEtag, PRIVATE_ETAG_CACHE_CONTROL } from "@/lib/http-cache";

const yearSchema = z.object({
  name: z.string().min(4),
  startDate: z.string(),
  endDate: z.string(),
  isCurrent: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const years = await prisma.academicYear.findMany({
      where: { schoolId },
      orderBy: { startDate: "desc" },
    });
    return jsonWithEtag(
      req,
      { years },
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
    const parsed = yearSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { name, startDate, endDate, isCurrent } = parsed.data;
    const year = await prisma.$transaction(async (tx) => {
      if (isCurrent) {
        await tx.academicYear.updateMany({
          where: { schoolId },
          data: { isCurrent: false },
        });
      }
      return tx.academicYear.create({
        data: {
          schoolId,
          name,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          isCurrent: Boolean(isCurrent),
        },
      });
    });

    return NextResponse.json({ year }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create academic year" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { id } = await req.json();

    await prisma.$transaction([
      prisma.academicYear.updateMany({ where: { schoolId }, data: { isCurrent: false } }),
      prisma.academicYear.updateMany({ where: { id, schoolId }, data: { isCurrent: true } }),
    ]);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update academic year" }, { status: 400 });
  }
}
