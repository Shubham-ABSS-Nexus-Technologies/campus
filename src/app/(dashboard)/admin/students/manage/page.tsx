import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { StudentLifecycleClient } from "@/components/modules/StudentLifecycleClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function StudentLifecyclePage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [students, sections] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } } },
      orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { rollNumber: "asc" }],
    }),
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true, academicYear: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Student Lifecycle &amp; Bulk CSV</h1>
          <p className="text-sm text-slate-500">
            Validate and import CSV/Excel student rosters or batch-promote students to the next class/session.
          </p>
        </div>
        <BulkExcelImport type="students" />
      </div>
      <StudentLifecycleClient
        students={students.map((s) => ({
          id: s.id,
          name: `${s.firstName} ${s.lastName}`,
          admissionNumber: s.admissionNumber,
          rollNumber: s.rollNumber,
          className: `${s.section.classLevel.name}-${s.section.name}`,
          sectionId: s.sectionId,
        }))}
        sections={sections.map((sec) => ({
          id: sec.id,
          label: `${sec.classLevel.name}-${sec.name} (${sec.academicYear.name})`,
        }))}
      />
    </div>
  );
}
