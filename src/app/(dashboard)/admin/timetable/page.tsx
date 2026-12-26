import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminTimetableClient } from "@/components/modules/AdminTimetableClient";

export default async function AdminTimetablePage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, years, sections, subjects, staff, slots] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: {
        timetablePeriodsPerDay: true,
        timetableStartTime: true,
        timetablePeriodMinutes: true,
        lunchAfterPeriod: true,
        lunchDurationMinutes: true,
      },
    }),
    prisma.academicYear.findMany({ where: { schoolId }, orderBy: { startDate: "desc" } }),
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.staffProfile.findMany({
      where: { schoolId, user: { role: Role.TEACHER, isActive: true } },
      include: { user: { select: { name: true } } },
    }),
    prisma.timetableSlot.findMany({
      where: { schoolId },
      include: {
        section: { include: { classLevel: true } },
        subject: true,
        teacher: { include: { user: { select: { name: true } } } },
      },
      orderBy: [{ periodNumber: "asc" }],
    }),
  ]);

  const currentYearId = years.find((y) => y.isCurrent)?.id ?? years[0]?.id ?? "";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Visual Timetable &amp; Substitution Desk</h1>
        <p className="text-sm text-slate-500">
          Weekly class grid with teacher clash detection and 1-click daily substitution assignment.
        </p>
      </div>
      <AdminTimetableClient
        academicYearId={currentYearId}
        initialBellConfig={{
          periodsPerDay: school?.timetablePeriodsPerDay ?? 7,
          startTime: school?.timetableStartTime ?? "08:00",
          periodMinutes: school?.timetablePeriodMinutes ?? 45,
          lunchAfterPeriod: school?.lunchAfterPeriod ?? 4,
          lunchDurationMinutes: school?.lunchDurationMinutes ?? 45,
        }}
        sections={sections.map((s) => ({ id: s.id, label: `${s.classLevel.name}-${s.name}` }))}
        subjects={subjects}
        teachers={staff.map((t) => ({ id: t.id, name: t.user.name }))}
        initialSlots={slots.map((sl) => ({
          id: sl.id,
          sectionId: sl.sectionId,
          dayOfWeek: sl.dayOfWeek,
          periodNumber: sl.periodNumber,
          startTime: sl.startTime,
          endTime: sl.endTime,
          subjectName: sl.subject.name,
          teacherName: sl.teacher.user.name,
        }))}
      />
    </div>
  );
}
