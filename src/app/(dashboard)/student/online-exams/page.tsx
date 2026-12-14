import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { StudentOnlineExamClient } from "@/components/modules/StudentOnlineExamClient";

export default async function StudentOnlineExamsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const school = await prisma.school.findUnique({
    where: { id: schoolId },
    select: { hasOnlineExam: true },
  });
  if (!school?.hasOnlineExam) {
    redirect("/student");
  }

  const student = await prisma.studentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: { section: true },
  });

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
        <h1 className="text-2xl font-bold text-slate-900">Proctored Online Exams</h1>
        <p className="text-sm text-slate-500">
          Timed assessment portal with browser tab-switch &amp; fullscreen proctoring.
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
