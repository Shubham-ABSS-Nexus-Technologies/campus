import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AttendanceRegisterClient } from "@/components/modules/AttendanceRegisterClient";

export default async function AdminAttendancePage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, sections, subjects] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { attendanceMode: true } }),
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.subject.findMany({
      where: { schoolId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Smart Attendance Register</h1>
        <p className="text-sm text-slate-500">
          Daily once-per-day attendance (Main) or Subject-wise attendance (Option 2), with Late duration in minutes and instant absent alerts.
        </p>
      </div>
      <AttendanceRegisterClient
        sections={sections.map((s) => ({
          id: s.id,
          label: `${s.classLevel.name} - ${s.name}`,
        }))}
        subjects={subjects}
        defaultMode={school?.attendanceMode === "SUBJECT_WISE" ? "SUBJECT_WISE" : "DAILY"}
        allowModeSwitch={true}
      />
    </div>
  );
}
