import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function StudentClassroomPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  if (params.tab === "timetable") redirect("/student/timetable");
  if (params.tab === "attendance") redirect("/student/attendance");
  if (params.tab === "resources") redirect("/student/academics");
  if (params.tab === "homework" || params.tab === "assignments") redirect("/student/homework");

  const { schoolId, student, flags } = await getStudentContext();

  const [classSubjects, timetableSlots, allSchoolSubjects, syllabusTopics] = await Promise.all([
    student
      ? prisma.classSubject.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId },
          include: { subject: { select: { id: true, name: true, code: true } } },
        })
      : Promise.resolve([]),
    student
      ? prisma.timetableSlot.findMany({
          where: { schoolId, sectionId: student.sectionId },
          include: { subject: { select: { id: true, name: true, code: true } } },
        })
      : Promise.resolve([]),
    prisma.subject.findMany({
      where: { schoolId },
      select: { id: true, name: true, code: true },
      orderBy: { name: "asc" },
    }),
    student
      ? prisma.syllabusTopic.findMany({
          where: { schoolId, sectionId: student.sectionId },
          orderBy: { updatedAt: "asc" },
        })
      : [],
  ]);

  const classSubjMap = new Map<string, { id: string; name: string; code: string }>();
  for (const cs of classSubjects) classSubjMap.set(cs.subject.id, cs.subject);
  for (const ts of timetableSlots) classSubjMap.set(ts.subject.id, ts.subject);
  const subjects =
    classSubjMap.size > 0
      ? Array.from(classSubjMap.values()).sort((a, b) => a.name.localeCompare(b.name))
      : allSchoolSubjects;

  const classLabel = student ? `${student.section.classLevel.name} - ${student.section.name}` : "Student Class";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academics &amp; Syllabus</h1>
          <p className="text-sm text-slate-500">
            {flags.institutionType === "COLLEGE"
              ? "Program subjects and chapter-wise syllabus completion tracker."
              : "Enrolled class subjects and live syllabus progress from your teachers."}
          </p>
        </div>
        <Badge variant="outline">{classLabel}</Badge>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-red-600" />
            Subjects &amp; Live Syllabus Tracker ({subjects.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.length > 0 ? (
            subjects.map((sub) => {
              const subTopics = syllabusTopics.filter(
                (t) => t.subjectName.trim().toLowerCase() === sub.name.trim().toLowerCase()
              );
              const doneCount = subTopics.filter((t) => t.isCompleted).length;
              const pct = subTopics.length > 0 ? Math.round((doneCount / subTopics.length) * 100) : 0;
              return (
                <div key={sub.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{sub.name}</span>
                    <Badge variant="outline">{sub.code}</Badge>
                  </div>
                  {subTopics.length > 0 ? (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-[11px] text-slate-600">
                        <span>Syllabus Progress</span>
                        <span className="font-semibold text-emerald-700">
                          {doneCount}/{subTopics.length} units ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                        <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                      </div>
                      <div className="space-y-1 pt-1">
                        {subTopics.slice(0, 5).map((t) => (
                          <div key={t.id} className="flex items-center justify-between text-[11px]">
                            <span className={t.isCompleted ? "line-through text-slate-400" : "text-slate-700"}>
                              {t.title}
                            </span>
                            <Badge variant={t.isCompleted ? "success" : "warning"}>
                              {t.isCompleted ? "Done" : "Active"}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      No syllabus units added by subject teacher yet.
                    </p>
                  )}
                </div>
              );
            })
          ) : (
            <p className="text-sm text-slate-500 sm:col-span-3">
              Subjects and syllabus units will appear once configured by your school.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
