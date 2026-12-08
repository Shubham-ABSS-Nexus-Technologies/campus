import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { TeacherAiToolsClient } from "@/components/modules/TeacherAiToolsClient";

export default async function TeacherAiToolsPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.TEACHER && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [classLevels, subjects, students] = await Promise.all([
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } } },
      take: 20,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">AI Teaching Assistant</h1>
        <p className="text-sm text-slate-500">
          Generate NEP-2020 Question Papers and personalized Student Performance Remarks.
        </p>
      </div>
      <TeacherAiToolsClient
        classNames={classLevels.map((c) => c.name)}
        subjectNames={subjects.map((s) => s.name)}
        students={students.map((s) => ({
          name: `${s.firstName} ${s.lastName}`,
          className: `${s.section.classLevel.name}-${s.section.name}`,
        }))}
      />
    </div>
  );
}
