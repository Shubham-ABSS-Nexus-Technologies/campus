import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { TeacherLmsClient } from "@/components/modules/TeacherLmsClient";

export default async function TeacherLmsPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.TEACHER && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [classLevels, subjects, courses, exams] = await Promise.all([
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.lmsCourse.findMany({
      where: { schoolId },
      include: {
        chapters: {
          orderBy: { orderIndex: "asc" },
          include: {
            lessons: {
              orderBy: { orderIndex: "asc" },
              include: { _count: { select: { progress: true } } },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.onlineExam.findMany({
      where: { schoolId },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        attempts: {
          include: {
            student: true,
            proctorLogs: { orderBy: { createdAt: "desc" } },
          },
        },
      },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Classroom LMS &amp; Proctored Exams</h1>
        <p className="text-sm text-slate-500">
          Build chapter-wise PDF/video courses, create timed online exams, and review proctoring integrity scores.
        </p>
      </div>
      <TeacherLmsClient
        classLevels={classLevels}
        subjects={subjects}
        courses={courses.map((c) => ({
          id: c.id,
          title: c.title,
          description: c.description ?? "",
          chapters: c.chapters.map((ch) => ({
            id: ch.id,
            title: ch.title,
            lessons: ch.lessons.map((l) => ({
              id: l.id,
              title: l.title,
              contentType: l.contentType,
              contentUrl: l.contentUrl,
              completions: l._count.progress,
            })),
          })),
        }))}
        exams={exams.map((ex) => ({
          id: ex.id,
          title: ex.title,
          durationMinutes: ex.durationMinutes,
          totalMarks: ex.totalMarks,
          questionCount: ex.questions.length,
          attempts: ex.attempts.map((a) => ({
            id: a.id,
            studentName: `${a.student.firstName} ${a.student.lastName}`,
            autoScore: a.autoScore,
            manualScore: a.manualScore,
            totalScore: a.totalScore,
            integrityScore: a.integrityScore,
            status: a.status,
            proctorEvents: a.proctorLogs.map((pl) => `${pl.eventType}: ${pl.details ?? ""}`),
          })),
        }))}
      />
    </div>
  );
}
