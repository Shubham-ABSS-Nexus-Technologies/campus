import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherClassesClient } from "@/components/teacher/TeacherClassesClient";

export default async function TeacherClassesPage() {
  const { schoolId, staff, flags } = await getTeacherContext();

  const slots = staff?.timetableSlots ?? [];
  const sectionIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.id) ?? []),
      ...slots.map((s) => s.sectionId),
    ])
  );

  const [schoolTiming, sections, topics] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { lunchAfterPeriod: true, lunchDurationMinutes: true },
    }),
    sectionIds.length > 0
      ? prisma.section.findMany({
          where: { schoolId, id: { in: sectionIds } },
          include: {
            classLevel: true,
            students: {
              where: { status: "ACTIVE" },
              include: {
                user: { select: { phone: true, email: true } },
              },
              orderBy: { rollNumber: "asc" },
            },
          },
        })
      : Promise.resolve([]),
    sectionIds.length > 0
      ? prisma.syllabusTopic.findMany({
          where: { schoolId, sectionId: { in: sectionIds } },
          orderBy: { updatedAt: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const attGroups =
    sectionIds.length > 0
      ? await prisma.attendanceRecord.groupBy({
          by: ["studentId", "status"],
          where: { schoolId, sectionId: { in: sectionIds } },
          _count: { _all: true },
        })
      : [];

  const attStats = new Map<string, { total: number; present: number }>();
  for (const row of attGroups) {
    const cur = attStats.get(row.studentId) ?? { total: 0, present: 0 };
    cur.total += row._count._all;
    if (row.status === "PRESENT" || row.status === "LATE") cur.present += row._count._all;
    attStats.set(row.studentId, cur);
  }

  const subjectBySection = new Map<string, string>();
  for (const s of slots) {
    if (!subjectBySection.has(s.sectionId)) {
      subjectBySection.set(s.sectionId, s.subject.name);
    }
  }

  return (
    <TeacherClassesClient
      isCollege={flags.institutionType === "COLLEGE"}
      lunchConfig={{
        lunchAfterPeriod: schoolTiming?.lunchAfterPeriod ?? 4,
        lunchDurationMinutes: schoolTiming?.lunchDurationMinutes ?? 45,
      }}
      slots={slots.map((s) => ({
        id: s.id,
        dayOfWeek: s.dayOfWeek,
        periodNumber: s.periodNumber,
        startTime: s.startTime,
        endTime: s.endTime,
        subjectName: s.subject.name,
        sectionLabel: `${s.section.classLevel.name} (${s.section.name})`,
        room: s.room,
      }))}
      batches={sections.map((sec) => ({
        sectionId: sec.id,
        label: `${sec.classLevel.name} - ${sec.name}`,
        subjectName: subjectBySection.get(sec.id) ?? "Class Teacher",
        students: sec.students.map((st) => {
          const stat = attStats.get(st.id);
          const pct = stat && stat.total > 0 ? Math.round((stat.present / stat.total) * 100) : 100;
          return {
            id: st.id,
            name: `${st.firstName} ${st.lastName}`,
            rollNumber: st.rollNumber,
            admissionNumber: st.admissionNumber,
            attendancePct: pct,
            contact: st.user.phone || st.user.email,
          };
        }),
      }))}
      initialTopics={topics.map((t) => ({
        id: t.id,
        sectionId: t.sectionId,
        subjectName: t.subjectName,
        title: t.title,
        isCompleted: t.isCompleted,
      }))}
    />
  );
}
