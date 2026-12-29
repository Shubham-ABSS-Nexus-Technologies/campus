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

    const student = await prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      select: { id: true },
    });
    if (!student) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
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

    const updated = await prisma.homeworkSubmission.updateMany({
      where: { id: body.submissionId, schoolId },
      data: {
        status: body.status ?? "GRADED",
        ...(body.feedback !== undefined ? { feedback: body.feedback } : {}),
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Submission not found" }, { status: 404 });
    }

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
