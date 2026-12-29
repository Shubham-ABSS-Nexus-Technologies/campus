import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

const termSchema = z.object({
  type: z.literal("TERM"),
  academicYearId: z.string().min(1),
  name: z.string().min(2),
  startDate: z.string(),
  endDate: z.string(),
});

const scheduleSchema = z.object({
  type: z.literal("SCHEDULE"),
  examTermId: z.string().min(1),
  classLevelId: z.string().min(1),
  subjectId: z.string().min(1),
  examDate: z.string(),
  theoryMaxMarks: z.coerce.number().int().min(1).default(80),
  practicalMaxMarks: z.coerce.number().int().min(0).default(20),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "EXAMS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 50,
      maxLimit: 200,
    });
    const where = { schoolId };

    const [total, terms] = await Promise.all([
      prisma.examTerm.count({ where }),
      prisma.examTerm.findMany({
        where,
        include: {
          academicYear: true,
          schedules: {
            include: { classLevel: true, subject: true },
            orderBy: { examDate: "asc" },
          },
        },
        orderBy: { startDate: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      terms,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "EXAMS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.type === "TERM") {
      const parsed = termSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
      const term = await prisma.examTerm.create({
        data: {
          schoolId,
          academicYearId: parsed.data.academicYearId,
          name: parsed.data.name,
          startDate: new Date(parsed.data.startDate),
          endDate: new Date(parsed.data.endDate),
        },
      });
      return NextResponse.json({ term }, { status: 201 });
    }

    if (body.type === "SCHEDULE") {
      const parsed = scheduleSchema.safeParse(body);
      if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
      const maxMarks = parsed.data.theoryMaxMarks + parsed.data.practicalMaxMarks;
      const schedule = await prisma.examSchedule.create({
        data: {
          schoolId,
          examTermId: parsed.data.examTermId,
          classLevelId: parsed.data.classLevelId,
          subjectId: parsed.data.subjectId,
          examDate: new Date(parsed.data.examDate),
          theoryMaxMarks: parsed.data.theoryMaxMarks,
          practicalMaxMarks: parsed.data.practicalMaxMarks,
          maxMarks,
          passMarks: Math.ceil(maxMarks * 0.33),
        },
      });
      return NextResponse.json({ schedule }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to create exam record" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "EXAMS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { termId, isPublished } = await req.json();
    await prisma.examTerm.updateMany({
      where: { id: termId, schoolId },
      data: { isPublished: Boolean(isPublished) },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update term" }, { status: 400 });
  }
}
