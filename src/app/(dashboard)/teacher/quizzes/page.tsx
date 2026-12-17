import Link from "next/link";
import { ShieldCheck, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function TeacherQuizzesPage() {
  const { schoolId } = await getTeacherContext();

  const quizzes = await prisma.onlineExam.findMany({
    where: { schoolId },
    include: { _count: { select: { questions: true, attempts: true } } },
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Online CBT Quizzes &amp; Assessments</h1>
          <p className="text-sm text-slate-500">Create timed MCQ quizzes, publish tests, and review attempt analytics.</p>
        </div>
        <Link
          href="/teacher/lms"
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500"
        >
          <Plus className="h-3.5 w-3.5" /> Create / Manage Quiz
        </Link>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-indigo-600" /> Quizzes ({quizzes.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {quizzes.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No online quizzes created yet.</p>
          ) : (
            quizzes.map((q) => (
              <div key={q.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{q.title}</p>
                  <p className="text-xs text-slate-500">{q.durationMinutes} mins · {q.totalMarks} marks · {q._count.questions} questions · {q._count.attempts} attempts</p>
                </div>
                <Badge variant={q.isPublished ? "success" : "warning"}>{q.isPublished ? "PUBLISHED" : "DRAFT"}</Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
