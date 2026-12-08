import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminExamsClient } from "@/components/modules/AdminExamsClient";

export default async function AdminExamsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [terms, years, classLevels, subjects] = await Promise.all([
    prisma.examTerm.findMany({
      where: { schoolId },
      include: {
        academicYear: true,
        schedules: { include: { classLevel: true, subject: true }, orderBy: { examDate: "asc" } },
      },
      orderBy: { startDate: "desc" },
    }),
    prisma.academicYear.findMany({ where: { schoolId }, orderBy: { startDate: "desc" } }),
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Exams &amp; NEP 2020 Report Cards</h1>
        <p className="text-sm text-slate-500">
          Create exam terms, schedule subject papers, and publish results.
        </p>
      </div>
      <AdminExamsClient
        initialTerms={terms.map((t) => ({
          id: t.id,
          name: t.name,
          academicYear: t.academicYear.name,
          isPublished: t.isPublished,
          schedules: t.schedules.map((sc) => ({
            id: sc.id,
            className: sc.classLevel.name,
            subjectName: sc.subject.name,
            examDate: sc.examDate.toISOString().slice(0, 10),
            maxMarks: sc.maxMarks,
          })),
        }))}
        years={years}
        classLevels={classLevels}
        subjects={subjects}
      />
    </div>
  );
}
