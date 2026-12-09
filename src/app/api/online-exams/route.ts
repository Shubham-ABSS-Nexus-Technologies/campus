import { NextRequest, NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN, Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "START_ATTEMPT") {
      const student = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
      });
      if (!student) return NextResponse.json({ error: "Student not found" }, { status: 404 });

      const attempt = await prisma.onlineExamAttempt.upsert({
        where: { examId_studentId: { examId: body.examId, studentId: student.id } },
        update: {},
        create: {
          schoolId,
          examId: body.examId,
          studentId: student.id,
        },
      });
      return NextResponse.json({ attempt });
    }

    if (body.action === "SUBMIT_ATTEMPT") {
      const attempt = await prisma.onlineExamAttempt.findFirst({
        where: { id: body.attemptId, schoolId },
        include: { exam: { include: { questions: true } } },
      });
      if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });

      const answers: Record<string, string | number> = body.answers ?? {};
      let autoScore = 0;
      for (const q of attempt.exam.questions) {
        if (q.type === "MCQ" && q.correctOptionIndex !== null) {
          if (Number(answers[q.id]) === q.correctOptionIndex) {
            autoScore += q.marks;
          }
        }
      }

      const hasSubjective = attempt.exam.questions.some((q) => q.type === "SUBJECTIVE");
      const updated = await prisma.onlineExamAttempt.update({
        where: { id: attempt.id },
        data: {
          answers: answers as Prisma.InputJsonValue,
          autoScore,
          totalScore: autoScore + attempt.manualScore,
          status: hasSubjective ? "SUBMITTED" : "GRADED",
          submittedAt: new Date(),
        },
      });

      return NextResponse.json({ attempt: updated });
    }

    if (session.role === Role.STUDENT) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.action === "CREATE_EXAM") {
      const exam = await prisma.onlineExam.create({
        data: {
          schoolId,
          classLevelId: body.classLevelId,
          subjectId: body.subjectId,
          teacherId: session.userId,
          title: body.title,
          durationMinutes: Number(body.durationMinutes) || 30,
          totalMarks: Number(body.totalMarks) || 20,
          proctoringEnabled: body.proctoringEnabled !== false,
        },
      });
      return NextResponse.json({ exam }, { status: 201 });
    }

    if (body.action === "ADD_QUESTION") {
      const count = await prisma.onlineQuestion.count({ where: { schoolId, examId: body.examId } });
      const q = await prisma.onlineQuestion.create({
        data: {
          schoolId,
          examId: body.examId,
          type: body.type ?? "MCQ",
          prompt: body.prompt,
          options: Array.isArray(body.options) ? body.options : [],
          correctOptionIndex:
            body.correctOptionIndex !== undefined && body.correctOptionIndex !== null
              ? Number(body.correctOptionIndex)
              : null,
          marks: Number(body.marks) || 1,
          orderIndex: count + 1,
        },
      });
      return NextResponse.json({ question: q }, { status: 201 });
    }

    if (body.action === "GRADE_MANUAL") {
      const attempt = await prisma.onlineExamAttempt.findFirst({
        where: { id: body.attemptId, schoolId },
      });
      if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });
      const manualScore = Number(body.manualScore) || 0;
      const updated = await prisma.onlineExamAttempt.update({
        where: { id: attempt.id },
        data: {
          manualScore,
          totalScore: attempt.autoScore + manualScore,
          status: "GRADED",
        },
      });
      return NextResponse.json({ attempt: updated });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    console.error("OnlineExam POST error:", err);
    return NextResponse.json({ error: "Exam operation failed" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.STUDENT, Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { attemptId, eventType, details, snapshotUrl } = await req.json();

    const attempt = await prisma.onlineExamAttempt.findFirst({
      where: { id: attemptId, schoolId },
    });
    if (!attempt) return NextResponse.json({ error: "Attempt not found" }, { status: 404 });

    const penalty = eventType === "TAB_SWITCH" ? 15 : eventType === "FULLSCREEN_EXIT" ? 10 : 0;
    const nextIntegrity = Math.max(0, attempt.integrityScore - penalty);

    await prisma.$transaction([
      prisma.proctorLog.create({
        data: {
          schoolId,
          attemptId,
          eventType,
          details,
          snapshotUrl,
        },
      }),
      prisma.onlineExamAttempt.update({
        where: { id: attemptId },
        data: { integrityScore: nextIntegrity },
      }),
    ]);

    return NextResponse.json({ integrityScore: nextIntegrity });
  } catch {
    return NextResponse.json({ error: "Proctor log failed" }, { status: 400 });
  }
}
