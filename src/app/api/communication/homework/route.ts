import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { buildHomeworkRoleScope, getParentLinkedStudents } from "@/lib/guardian-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getTeacherAccessScope, isSafeHttpOrUploadUrl } from "@/lib/security";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

const hwSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().min(1),
  title: z.string().min(3),
  description: z.string().min(3),
  dueDate: z.string(),
  attachmentUrl: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 50,
      maxLimit: 300,
    });

    let studentSectionId: string | null = null;
    let parentSectionIds: string[] = [];
    let teacherStaffId: string | null = null;
    let teacherSectionIds: string[] = [];

    if (session.role === Role.STUDENT) {
      const stu = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        select: { sectionId: true },
      });
      studentSectionId = stu?.sectionId ?? null;
    } else if (session.role === Role.PARENT) {
      const linked = await getParentLinkedStudents(schoolId, session.userId);
      parentSectionIds = linked.map((c) => c.sectionId);
    } else if (session.role === Role.TEACHER) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      teacherStaffId = scope.staffId;
      teacherSectionIds = Array.from(scope.assignedSectionIds);
    }

    const decision = buildHomeworkRoleScope({
      schoolId,
      role: session.role,
      studentSectionId,
      parentSectionIds,
      teacherStaffId,
      teacherSectionIds,
    });

    if (!decision.allowed) {
      return NextResponse.json({ error: decision.error }, { status: decision.status });
    }

    if (decision.empty) {
      return NextResponse.json({
        homeworks: [],
        pagination: buildPaginationMeta(page, limit, 0),
      });
    }

    const where = decision.where;

    const [total, homeworks] = await Promise.all([
      prisma.homework.count({ where }),
      prisma.homework.findMany({
        where,
        include: {
          section: { include: { classLevel: true } },
          subject: true,
          teacher: { include: { user: { select: { name: true } } } },
        },
        orderBy: { dueDate: "asc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      homeworks,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = hwSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    if (!isSafeHttpOrUploadUrl(parsed.data.attachmentUrl)) {
      return NextResponse.json({ error: "Invalid attachment URL protocol." }, { status: 400 });
    }

    const [staff, section, subject] = await Promise.all([
      prisma.staffProfile.findFirst({ where: { schoolId, userId: session.userId } }),
      prisma.section.findFirst({ where: { id: parsed.data.sectionId, schoolId } }),
      prisma.subject.findFirst({ where: { id: parsed.data.subjectId, schoolId } }),
    ]);
    if (!staff || !section || !subject) {
      return NextResponse.json({ error: "Staff, Section, or Subject not found" }, { status: 404 });
    }

    const hw = await prisma.homework.create({
      data: {
        schoolId,
        academicYearId: section.academicYearId,
        sectionId: section.id,
        subjectId: subject.id,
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

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);
    const { homeworkId, content, attachmentUrl } = (await req.json()) as {
      homeworkId?: string;
      content?: string;
      attachmentUrl?: string;
    };

    if (!homeworkId) {
      return NextResponse.json({ error: "homeworkId is required" }, { status: 400 });
    }
    if (!isSafeHttpOrUploadUrl(attachmentUrl)) {
      return NextResponse.json({ error: "Invalid attachment URL protocol." }, { status: 400 });
    }

    const student = await prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      select: { id: true, sectionId: true },
    });
    if (!student) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
    }

    const hw = await prisma.homework.findFirst({
      where: { id: homeworkId, schoolId, sectionId: student.sectionId },
      select: { id: true },
    });
    if (!hw) {
      return NextResponse.json(
        { error: "Forbidden: Homework does not belong to your class section." },
        { status: 403 }
      );
    }

    const submission = await prisma.homeworkSubmission.upsert({
      where: {
        homeworkId_studentId: { homeworkId, studentId: student.id },
      },
      update: {
        content: content?.trim() || "Submitted online",
        attachmentUrls: attachmentUrl ? [attachmentUrl] : [],
        status: "SUBMITTED",
      },
      create: {
        schoolId,
        homeworkId,
        studentId: student.id,
        content: content?.trim() || "Submitted online",
        attachmentUrls: attachmentUrl ? [attachmentUrl] : [],
        status: "SUBMITTED",
      },
    });

    return NextResponse.json({ submission });
  } catch {
    return NextResponse.json({ error: "Failed to submit assignment" }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = (await req.json()) as {
      action?: string;
      homeworkId?: string;
      title?: string;
      description?: string;
      dueDate?: string;
      attachmentUrl?: string;
      submissionId?: string;
      feedback?: string;
      status?: "GRADED" | "SUBMITTED";
    };

    if (body.action === "EDIT_HOMEWORK" && body.homeworkId) {
      if (!isSafeHttpOrUploadUrl(body.attachmentUrl)) {
        return NextResponse.json({ error: "Invalid attachment URL protocol." }, { status: 400 });
      }
      const staff =
        session.role === Role.TEACHER
          ? await prisma.staffProfile.findFirst({ where: { schoolId, userId: session.userId } })
          : null;

      const res = await prisma.homework.updateMany({
        where: {
          id: body.homeworkId,
          schoolId,
          ...(staff ? { teacherId: staff.id } : {}),
        },
        data: {
          ...(body.title?.trim() ? { title: body.title.trim() } : {}),
          ...(body.description?.trim() ? { description: body.description.trim() } : {}),
          ...(body.dueDate ? { dueDate: new Date(body.dueDate) } : {}),
          ...(body.attachmentUrl !== undefined
            ? { attachmentUrls: body.attachmentUrl ? [body.attachmentUrl] : [] }
            : {}),
        },
      });
      if (res.count === 0) {
        return NextResponse.json({ error: "Homework not found" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, message: "Homework updated." });
    }

    if (!body.submissionId) {
      return NextResponse.json({ error: "submissionId is required" }, { status: 400 });
    }

    const staff =
      session.role === Role.TEACHER
        ? await prisma.staffProfile.findFirst({ where: { schoolId, userId: session.userId }, select: { id: true } })
        : null;

    const submission = await prisma.homeworkSubmission.findFirst({
      where: {
        id: body.submissionId,
        schoolId,
        ...(staff ? { homework: { teacherId: staff.id } } : {}),
      },
      select: { id: true },
    });
    if (!submission) {
      return NextResponse.json(
        { error: "Submission not found or you do not own this assignment." },
        { status: 403 }
      );
    }

    await prisma.homeworkSubmission.update({
      where: { id: submission.id },
      data: {
        status: body.status ?? "GRADED",
        ...(body.feedback !== undefined ? { feedback: body.feedback } : {}),
      },
    });

    return NextResponse.json({ ok: true, message: "Submission graded." });
  } catch {
    return NextResponse.json({ error: "Failed to update homework" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

    const staff =
      session.role === Role.TEACHER
        ? await prisma.staffProfile.findFirst({ where: { schoolId, userId: session.userId } })
        : null;

    const deleted = await prisma.homework.deleteMany({
      where: {
        id,
        schoolId,
        ...(staff ? { teacherId: staff.id } : {}),
      },
    });

    if (deleted.count === 0) {
      return NextResponse.json({ error: "Homework not found" }, { status: 404 });
    }
    return NextResponse.json({ ok: true, message: "Homework deleted." });
  } catch {
    return NextResponse.json({ error: "Failed to delete homework" }, { status: 400 });
  }
}
