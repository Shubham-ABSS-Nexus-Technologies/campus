import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentClassroomClient } from "@/components/student/StudentClassroomClient";

export default async function StudentClassroomPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { session, schoolId, student, flags } = await getStudentContext();

  const [slots, attendance, courses, homeworks, subjects] = await Promise.all([
    student
      ? prisma.timetableSlot.findMany({
          where: { schoolId, sectionId: student.sectionId },
          include: { subject: true, teacher: { include: { user: { select: { name: true } } } } },
          orderBy: { periodNumber: "asc" },
        })
      : [],
    student
      ? prisma.attendanceRecord.findMany({
          where: { schoolId, studentId: student.id },
          orderBy: { date: "desc" },
          take: 30,
        })
      : [],
    student
      ? prisma.lmsCourse.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId },
          include: {
            chapters: { include: { lessons: true }, orderBy: { orderIndex: "asc" } },
          },
        })
      : [],
    student
      ? prisma.homework.findMany({
          where: { schoolId, sectionId: student.sectionId },
          include: {
            subject: true,
            submissions: { where: { studentId: student.id } },
          },
          orderBy: { dueDate: "desc" },
        })
      : [],
    prisma.subject.findMany({ where: { schoolId }, select: { id: true, name: true } }),
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const initialTab = params.tab ?? "timetable";

  return (
    <StudentClassroomClient
      key={`${session.userId}-${initialTab}`}
      isCollege={flags.institutionType === "COLLEGE"}
      initialTab={initialTab}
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
  );
}
