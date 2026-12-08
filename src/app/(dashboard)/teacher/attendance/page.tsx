import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AttendanceRegisterClient } from "@/components/modules/AttendanceRegisterClient";

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== Role.TEACHER) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);
  const params = await searchParams;

  const sections = await prisma.section.findMany({
    where: { schoolId },
    include: { classLevel: true },
    orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">30-Second Class Attendance</h1>
        <p className="text-sm text-slate-500">
          Tap Absent or Late for exceptions and hit Save &amp; Notify.
        </p>
      </div>
      <AttendanceRegisterClient
        sections={sections.map((s) => ({
          id: s.id,
          label: `${s.classLevel.name} - ${s.name}`,
        }))}
        defaultSectionId={params.sectionId}
      />
    </div>
  );
}
