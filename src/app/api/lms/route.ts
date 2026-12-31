import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { isSafeHttpOrUploadUrl } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN, Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "MARK_COMPLETE") {
      const [student, lesson] = await Promise.all([
        prisma.studentProfile.findFirst({ where: { schoolId, userId: session.userId } }),
        prisma.lmsLesson.findFirst({ where: { id: String(body.lessonId ?? ""), schoolId }, select: { id: true } }),
      ]);
      if (!student || !lesson) {
        return NextResponse.json({ error: "Student profile or lesson not found" }, { status: 404 });
      }

      await prisma.lmsProgress.upsert({
        where: { lessonId_studentId: { lessonId: lesson.id, studentId: student.id } },
        update: {},
        create: { schoolId, lessonId: lesson.id, studentId: student.id },
      });
      return NextResponse.json({ ok: true });
    }

    if (session.role === Role.STUDENT) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.action === "CREATE_COURSE") {
      const course = await prisma.lmsCourse.create({
        data: {
          schoolId,
          classLevelId: body.classLevelId,
          subjectId: body.subjectId,
          teacherId: session.userId,
          title: body.title,
          description: body.description,
        },
      });
      return NextResponse.json({ course }, { status: 201 });
    }

    if (body.action === "CREATE_CHAPTER") {
      const courseId = String(body.courseId ?? "");
      const [course, count] = await Promise.all([
        prisma.lmsCourse.findFirst({ where: { id: courseId, schoolId }, select: { id: true } }),
        prisma.lmsChapter.count({ where: { schoolId, courseId } }),
      ]);
      if (!course) return NextResponse.json({ error: "Course not found" }, { status: 404 });
      const chapter = await prisma.lmsChapter.create({
        data: {
          schoolId,
          courseId: course.id,
          title: body.title,
          orderIndex: count + 1,
        },
      });
      return NextResponse.json({ chapter }, { status: 201 });
    }

    if (body.action === "CREATE_LESSON") {
      if (!isSafeHttpOrUploadUrl(body.contentUrl)) {
        return NextResponse.json({ error: "Invalid lesson contentUrl protocol." }, { status: 400 });
      }
      const chapterId = String(body.chapterId ?? "");
      const [chapter, count] = await Promise.all([
        prisma.lmsChapter.findFirst({ where: { id: chapterId, schoolId }, select: { id: true } }),
        prisma.lmsLesson.count({ where: { schoolId, chapterId } }),
      ]);
      if (!chapter) return NextResponse.json({ error: "Chapter not found" }, { status: 404 });
      const lesson = await prisma.lmsLesson.create({
        data: {
          schoolId,
          chapterId: chapter.id,
          title: body.title,
          contentType: body.contentType ?? "PDF",
          contentUrl: body.contentUrl || null,
          bodyText: body.bodyText || null,
          orderIndex: count + 1,
        },
      });
      return NextResponse.json({ lesson }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("LMS POST error:", err);
    return NextResponse.json({ error: "LMS operation failed" }, { status: 400 });
  }
}
