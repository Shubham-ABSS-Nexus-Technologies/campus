import Link from "next/link";
import { BookOpen, ExternalLink, FolderOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function StudentAcademicsPage() {
  const { schoolId, student } = await getStudentContext();

  const [materials, courses, subjects] = await Promise.all([
    student
      ? prisma.studyMaterial.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId },
          orderBy: { createdAt: "desc" },
          take: 60,
        })
      : [],
    student
      ? prisma.lmsCourse.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId },
          include: { chapters: { include: { lessons: true }, orderBy: { orderIndex: "asc" } } },
        })
      : [],
    prisma.subject.findMany({ where: { schoolId }, select: { id: true, name: true } }),
  ]);

  const subjMap = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Study Materials</h1>
          <p className="text-sm text-slate-500">
            {student ? `${student.section.classLevel.name} - ${student.section.name}` : "Your"} notes, PDFs, worksheets, and chapter resources.
          </p>
        </div>
        <Link
          href="/student/lms"
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-500"
        >
          Open LMS Player
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-indigo-600" /> Study Material Vault ({materials.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {materials.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No study materials uploaded for your class yet.</p>
          ) : (
            materials.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{m.title}</p>
                  <p className="text-xs text-slate-500">
                    {m.subjectId ? subjMap.get(m.subjectId) ?? "Subject" : "General"} ·{" "}
                    {new Date(m.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{m.materialType}</Badge>
                  <a
                    href={m.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50"
                  >
                    Download / View <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {courses.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2">
          {courses.map((course) => (
            <Card key={course.id}>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <FolderOpen className="h-4 w-4 text-red-600" />
                  {course.title}
                </CardTitle>
                <Badge variant="outline">{subjMap.get(course.subjectId) ?? "Course"}</Badge>
              </CardHeader>
              <CardContent className="space-y-2">
                {course.chapters
                  .flatMap((ch) => ch.lessons)
                  .map((l) => (
                    <div key={l.id} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
                      <span className="font-medium text-slate-800">{l.title}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">{l.contentType}</Badge>
                        {l.contentUrl && (
                          <a
                            href={l.contentUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-red-600 hover:underline inline-flex items-center gap-0.5"
                          >
                            Open <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  ))}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
