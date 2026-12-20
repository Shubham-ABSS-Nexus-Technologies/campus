import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AcademicsManagerClient } from "@/components/modules/AcademicsManagerClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AdminAcademicsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [years, classLevels, sections, subjects, staff, slots] = await Promise.all([
    prisma.academicYear.findMany({ where: { schoolId }, orderBy: { startDate: "desc" } }),
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.section.findMany({
      where: { schoolId },
      include: {
        classLevel: true,
        academicYear: true,
        classTeacher: { include: { user: { select: { name: true } } } },
        _count: { select: { students: true } },
      },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.staffProfile.findMany({
      where: { schoolId },
      include: { user: { select: { name: true } } },
    }),
    prisma.timetableSlot.findMany({
      where: { schoolId },
      include: {
        section: { include: { classLevel: true } },
        subject: true,
        teacher: { include: { user: { select: { name: true } } } },
      },
      orderBy: [{ dayOfWeek: "asc" }, { periodNumber: "asc" }],
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academics &amp; Timetable Setup</h1>
          <p className="text-sm text-slate-500">
            Manage academic sessions, Nursery–Class 12 sections, subjects, and weekly timetables.
          </p>
        </div>
        <BulkExcelImport type="classes" />
      </div>
      <AcademicsManagerClient
        initialYears={years.map((y) => ({
          ...y,
          startDate: y.startDate.toISOString(),
          endDate: y.endDate.toISOString(),
        }))}
        classLevels={classLevels}
        initialSections={sections}
        initialSubjects={subjects}
        staff={staff}
        initialSlots={slots}
      />
    </div>
  );
}
