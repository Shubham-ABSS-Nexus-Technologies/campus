import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherAssignmentsClient } from "@/components/teacher/TeacherAssignmentsClient";

export default async function TeacherAssignmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { schoolId, staff, flags } = await getTeacherContext();

  const assignedSectionIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.id) ?? []),
      ...(staff?.timetableSlots.map((s) => s.sectionId) ?? []),
    ])
  );
  const assignedSubjectIds = Array.from(
    new Set(staff?.timetableSlots.map((s) => s.subjectId) ?? [])
  );

  const [sections, subjects, homeworks, courses] = await Promise.all([
    prisma.section.findMany({
      where: assignedSectionIds.length > 0 ? { schoolId, id: { in: assignedSectionIds } } : { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.subject.findMany({
      where: assignedSubjectIds.length > 0 ? { schoolId, id: { in: assignedSubjectIds } } : { schoolId },
      orderBy: { name: "asc" },
    }),
    prisma.homework.findMany({
      where: staff ? { schoolId, teacherId: staff.id } : { schoolId },
      include: {
        section: { include: { classLevel: true } },
        subject: true,
        submissions: {
          include: { student: { select: { firstName: true, lastName: true } } },
        },
      },
      orderBy: { dueDate: "desc" },
      take: 40,
    }),
    prisma.lmsCourse.findMany({
      where: { schoolId },
      include: {
        chapters: { include: { lessons: true }, orderBy: { orderIndex: "asc" } },
      },
      take: 15,
    }),
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  return (
    <TeacherAssignmentsClient
      key={params.tab ?? "homework"}
      isCollege={flags.institutionType === "COLLEGE"}
      initialTab={params.tab ?? "homework"}
      sections={sections.map((s) => ({ id: s.id, label: `${s.classLevel.name} - ${s.name}` }))}
      subjects={subjects.map((s) => ({ id: s.id, name: s.name }))}
      initialHomeworks={homeworks.map((h) => ({
        id: h.id,
        title: h.title,
        description: h.description,
        sectionLabel: `${h.section.classLevel.name} - ${h.section.name}`,
        subjectName: h.subject.name,
        dueDate: h.dueDate.toISOString(),
        attachmentUrl: h.attachmentUrls[0] ?? null,
        submissions: h.submissions.map((sub) => ({
          id: sub.id,
          studentName: `${sub.student.firstName} ${sub.student.lastName}`,
          status: sub.status,
          remarks: sub.feedback ?? sub.content,
        })),
      }))}
      courses={courses.map((c) => ({
        id: c.id,
        title: c.title,
        subjectName: subjectMap.get(c.subjectId) ?? "Course",
        lessons: c.chapters.flatMap((ch) =>
          ch.lessons.map((l) => ({
            id: l.id,
            title: l.title,
            contentType: l.contentType,
            contentUrl: l.contentUrl,
          }))
        ),
      }))}
    />
  );
}
