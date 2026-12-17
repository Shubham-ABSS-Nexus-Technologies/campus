import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherMaterialsClient } from "@/components/modules/TeacherMaterialsClient";

export default async function TeacherMaterialsPage() {
  const { schoolId } = await getTeacherContext();

  const [classes, subjects, materials] = await Promise.all([
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.studyMaterial.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" }, take: 50 }),
  ]);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const subjMap = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Study Material Vault</h1>
        <p className="text-sm text-slate-500">Upload chapter notes, syllabus PDFs, and worksheets for students.</p>
      </div>
      <TeacherMaterialsClient
        classes={classes.map((c) => ({ id: c.id, name: c.name }))}
        subjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
        initialMaterials={materials.map((m) => ({
          id: m.id,
          title: m.title,
          materialType: m.materialType,
          fileUrl: m.fileUrl,
          className: classMap.get(m.classLevelId) ?? "Class",
          subjectName: m.subjectId ? subjMap.get(m.subjectId) ?? "Subject" : "General",
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
