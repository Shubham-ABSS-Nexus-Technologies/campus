import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentOnlineExamClient } from "@/components/modules/StudentOnlineExamClient";

export default async function StudentQuizzesPage() {
  const { schoolId, student, flags } = await getStudentContext();
  if (!flags.hasOnlineExam) {
    redirect("/student");
  }

  const exams = student
    ? await prisma.onlineExam.findMany({
        where: { schoolId, classLevelId: student.section.classLevelId, isPublished: true },
        include: {
          questions: { orderBy: { orderIndex: "asc" } },
          attempts: { where: { studentId: student.id } },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Online Quizzes &amp; CBT Exams</h1>
        <p className="text-sm text-slate-500">
          Start timed MCQ &amp; subjective assessments directly and review your instant scores.
        </p>
      </div>

      <StudentOnlineExamClient
        exams={exams.map((ex) => ({
          id: ex.id,
          title: ex.title,
          durationMinutes: ex.durationMinutes,
          totalMarks: ex.totalMarks,
          proctoringEnabled: ex.proctoringEnabled,
          questions: ex.questions.map((q) => ({
            id: q.id,
            type: q.type,
            prompt: q.prompt,
            options: q.options,
            marks: q.marks,
          })),
          attempt: ex.attempts[0]
            ? {
                id: ex.attempts[0].id,
                status: ex.attempts[0].status,
                totalScore: ex.attempts[0].totalScore,
                integrityScore: ex.attempts[0].integrityScore,
              }
            : null,
        }))}
      />
    </div>
  );
}
