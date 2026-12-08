import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { TeacherMarksClient } from "@/components/modules/TeacherMarksClient";

export default async function TeacherMarksPage() {
  const session = await getSession();
  if (!session || (session.role !== Role.TEACHER && session.role !== Role.SCHOOL_ADMIN)) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const schedules = await prisma.examSchedule.findMany({
    where: { schoolId },
    include: { examTerm: true, classLevel: true, subject: true },
    orderBy: { examDate: "asc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Marks Entry &amp; Grading</h1>
        <p className="text-sm text-slate-500">
          Enter theory &amp; practical marks. CBSE grades and Audit Logs are updated automatically.
        </p>
      </div>
      <TeacherMarksClient
        schedules={schedules.map((s) => ({
          id: s.id,
          label: `${s.examTerm.name} — ${s.classLevel.name} · ${s.subject.name}`,
          theoryMax: s.theoryMaxMarks,
          practicalMax: s.practicalMaxMarks,
        }))}
      />
    </div>
  );
}
