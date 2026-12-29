import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherQuizzesClient } from "@/components/teacher/TeacherQuizzesClient";

export default async function TeacherQuizzesPage() {
  const { schoolId, staff } = await getTeacherContext();

  const assignedClassIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.classLevelId) ?? []),
      ...(staff?.timetableSlots.map((s) => s.section.classLevelId) ?? []),
    ])
  );
  const assignedSubjectIds = Array.from(
    new Set(staff?.timetableSlots.map((s) => s.subjectId) ?? [])
  );

  const [allClasses, allSubjects, quizzes] = await Promise.all([
    prisma.classLevel.findMany({
      where: assignedClassIds.length > 0 ? { schoolId, id: { in: assignedClassIds } } : { schoolId },
      orderBy: { displayOrder: "asc" },
    }),
    prisma.subject.findMany({
      where: assignedSubjectIds.length > 0 ? { schoolId, id: { in: assignedSubjectIds } } : { schoolId },
      orderBy: { name: "asc" },
    }),
    prisma.onlineExam.findMany({
      where: { schoolId },
      include: {
        questions: { orderBy: { orderIndex: "asc" } },
        attempts: {
          include: { student: { select: { firstName: true, lastName: true } } },
          orderBy: { submittedAt: "desc" },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  const classMap = new Map(allClasses.map((c) => [c.id, c.name]));
  const subjectMap = new Map(allSubjects.map((s) => [s.id, s.name]));

  return (
    <TeacherQuizzesClient
      classLevels={allClasses.map((c) => ({ id: c.id, name: c.name }))}
      subjects={allSubjects.map((s) => ({ id: s.id, name: s.name }))}
      quizzes={quizzes.map((q) => ({
        id: q.id,
        title: q.title,
        classLabel: classMap.get(q.classLevelId) ?? "Class",
        subjectLabel: subjectMap.get(q.subjectId) ?? "Subject",
        durationMinutes: q.durationMinutes,
        totalMarks: q.totalMarks,
        isPublished: q.isPublished,
        proctoringEnabled: q.proctoringEnabled,
        questions: q.questions.map((ques) => ({
          id: ques.id,
          type: ques.type,
          prompt: ques.prompt,
          options: Array.isArray(ques.options) ? (ques.options as string[]) : [],
          correctOptionIndex: ques.correctOptionIndex,
          marks: ques.marks,
        })),
        attempts: q.attempts.map((a) => ({
          id: a.id,
          studentName: `${a.student.firstName} ${a.student.lastName}`,
          autoScore: a.autoScore,
          manualScore: a.manualScore,
          totalScore: a.totalScore,
          integrityScore: a.integrityScore,
          status: a.status,
        })),
      }))}
    />
  );
}
