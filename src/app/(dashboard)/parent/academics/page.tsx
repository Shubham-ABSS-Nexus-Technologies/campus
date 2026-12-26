import { prisma } from "@/lib/prisma";
import { getParentContext } from "@/lib/parent-context";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";
import { StudentClassroomClient } from "@/components/student/StudentClassroomClient";

export default async function ParentAcademicsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { schoolId, children, activeChild, flags } = await getParentContext();

  const [schoolBell, slots, attendance, courses, homeworks, subjects, syllabusTopics] = await Promise.all([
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
    activeChild
      ? prisma.timetableSlot.findMany({
          where: { schoolId, sectionId: activeChild.sectionId },
          include: { subject: true, teacher: { include: { user: { select: { name: true } } } } },
          orderBy: { periodNumber: "asc" },
        })
      : [],
    activeChild
      ? prisma.attendanceRecord.findMany({
          where: { schoolId, studentId: activeChild.id },
          include: { subject: { select: { name: true } } },
          orderBy: { date: "desc" },
          take: 60,
        })
      : [],
    activeChild
      ? prisma.lmsCourse.findMany({
          where: { schoolId, classLevelId: activeChild.section.classLevelId },
          include: { chapters: { include: { lessons: true }, orderBy: { orderIndex: "asc" } } },
        })
      : [],
    activeChild
      ? prisma.homework.findMany({
          where: { schoolId, sectionId: activeChild.sectionId },
          include: {
            subject: true,
            submissions: { where: { studentId: activeChild.id } },
          },
          orderBy: { dueDate: "desc" },
        })
      : [],
    prisma.subject.findMany({ where: { schoolId }, select: { id: true, name: true, code: true }, orderBy: { name: "asc" } }),
    activeChild
      ? prisma.syllabusTopic.findMany({
          where: { schoolId, sectionId: activeChild.sectionId },
          orderBy: { updatedAt: "asc" },
        })
      : [],
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const initialTab = params.tab ?? "timetable";

  return (
    <div className="space-y-6">
      <ChildSwitcher
        activeChildId={activeChild?.id ?? null}
        childrenList={children.map(({ student }) => ({
          id: student.id,
          name: `${student.firstName} ${student.lastName}`,
          classLabel: `${student.section.classLevel.name}-${student.section.name}`,
          rollNumber: student.rollNumber,
        }))}
      />

      <StudentClassroomClient
        key={`${activeChild?.id ?? "none"}-${initialTab}`}
        isCollege={flags.institutionType === "COLLEGE"}
        initialTab={initialTab}
        classLabel={activeChild ? `${activeChild.section.classLevel.name} - ${activeChild.section.name}` : "Ward Class"}
        bellConfig={{
          periodsPerDay: schoolBell?.timetablePeriodsPerDay ?? 7,
          startTime: schoolBell?.timetableStartTime ?? "08:00",
          periodMinutes: schoolBell?.timetablePeriodMinutes ?? 45,
          lunchAfterPeriod: schoolBell?.lunchAfterPeriod ?? 4,
          lunchDurationMinutes: schoolBell?.lunchDurationMinutes ?? 45,
        }}
        syllabusTopics={syllabusTopics.map((t) => ({
          id: t.id,
          subjectName: t.subjectName,
          title: t.title,
          isCompleted: t.isCompleted,
        }))}
        subjects={subjects.map((s) => ({ id: s.id, name: s.name, code: s.code }))}
        slots={slots.map((s) => ({
          id: s.id,
          dayOfWeek: s.dayOfWeek,
          periodNumber: s.periodNumber,
          startTime: s.startTime,
          endTime: s.endTime,
          subjectName: s.subject.name,
          teacherName: s.teacher?.user.name ?? "",
        }))}
        attendance={attendance.map((a) => ({
          id: a.id,
          date: a.date.toISOString(),
          status: a.status,
          lateMinutes: a.lateMinutes ?? null,
          subjectName: a.subject?.name ?? null,
          remarks: a.remarks,
        }))}
        courses={courses.map((c) => ({
          id: c.id,
          title: c.title,
          subjectName: subjectMap.get(c.subjectId) ?? "Course",
          lessons: c.chapters.flatMap((ch) =>
            ch.lessons.map((l) => ({
              id: l.id,
              title: l.title,
              type: l.contentType,
              url: l.contentUrl,
            }))
          ),
        }))}
        homeworks={homeworks.map((h) => ({
          id: h.id,
          title: h.title,
          description: h.description,
          subjectName: h.subject.name,
          dueDate: h.dueDate.toISOString(),
          submitted: h.submissions.length > 0,
        }))}
      />
    </div>
  );
}
