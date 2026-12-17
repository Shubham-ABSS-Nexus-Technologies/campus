import { ExternalLink, BookOpen } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function StudentAcademicsPage() {
  const { schoolId, student } = await getStudentContext();

  const [materials, subjects] = await Promise.all([
    student
      ? prisma.studyMaterial.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId },
          orderBy: { createdAt: "desc" },
          take: 40,
        })
      : [],
    prisma.subject.findMany({ where: { schoolId }, select: { id: true, name: true } }),
  ]);

  const subjMap = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Academics &amp; Study Materials</h1>
        <p className="text-sm text-slate-500">
          {student ? `${student.section.classLevel.name} - ${student.section.name}` : "Your"} syllabus, notes, and worksheets.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><BookOpen className="h-5 w-5 text-indigo-600" /> Study Material Vault ({materials.length})</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {materials.length === 0 ? (
            <p className="py-6 text-sm text-slate-500">No study materials uploaded for your class yet.</p>
          ) : (
            materials.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{m.title}</p>
                  <p className="text-xs text-slate-500">
                    {m.subjectId ? subjMap.get(m.subjectId) ?? "Subject" : "General"} · {new Date(m.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{m.materialType}</Badge>
                  <a href={m.fileUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-indigo-700 hover:bg-indigo-50">
                    Download / View <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
