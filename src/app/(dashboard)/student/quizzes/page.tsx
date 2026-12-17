import Link from "next/link";
import { ShieldCheck, ArrowRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function StudentQuizzesPage() {
  const { schoolId, student } = await getStudentContext();

  const exams = student
    ? await prisma.onlineExam.findMany({
        where: { schoolId, classLevelId: student.section.classLevelId, isPublished: true },
        include: {
          attempts: { where: { studentId: student.id } },
          _count: { select: { questions: true } },
        },
        orderBy: { createdAt: "desc" },
      })
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Online Quizzes &amp; CBT Exams</h1>
        <p className="text-sm text-slate-500">Attempt timed assessments and view auto-graded results.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-red-600" /> Available Quizzes ({exams.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {exams.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No published quizzes for your class yet.</p>
          ) : (
            exams.map((ex) => {
              const attempt = ex.attempts[0];
              return (
                <div key={ex.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <p className="font-semibold text-slate-900">{ex.title}</p>
                    <p className="text-xs text-slate-500">{ex.durationMinutes} mins · {ex.totalMarks} marks · {ex._count.questions} questions</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {attempt ? (
                      <Badge variant="success">Score: {attempt.totalScore}/{ex.totalMarks}</Badge>
                    ) : (
                      <Link
                        href="/student/online-exams"
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500"
                      >
                        Start Quiz <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
