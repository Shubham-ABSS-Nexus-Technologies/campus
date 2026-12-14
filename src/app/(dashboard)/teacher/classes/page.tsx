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

  const [sections, topics] =
    sectionIds.length > 0
      ? await Promise.all([
          prisma.section.findMany({
            where: { schoolId, id: { in: sectionIds } },
            include: {
              classLevel: true,
              students: {
                where: { status: "ACTIVE" },
                include: {
                  user: { select: { phone: true, email: true } },
                  attendanceRecords: { take: 30, orderBy: { date: "desc" } },
                },
                orderBy: { rollNumber: "asc" },
              },
            },
          }),
          prisma.syllabusTopic.findMany({
            where: { schoolId, sectionId: { in: sectionIds } },
            orderBy: { updatedAt: "asc" },
          }),
        ])
      : [[], []];

  const subjectBySection = new Map<string, string>();
  for (const s of slots) {
    if (!subjectBySection.has(s.sectionId)) {
      subjectBySection.set(s.sectionId, s.subject.name);
    }
  }

  return (
    <TeacherClassesClient
      isCollege={flags.institutionType === "COLLEGE"}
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
          const total = st.attendanceRecords.length;
          const present = st.attendanceRecords.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
          const pct = total > 0 ? Math.round((present / total) * 100) : 100;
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
