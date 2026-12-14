import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentExamsClient } from "@/components/student/StudentExamsClient";

export default async function StudentExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { session, schoolId, school, student, flags } = await getStudentContext();

  const [schedules, marks, onlineExams, subjects] = await Promise.all([
    student
      ? prisma.examSchedule.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId },
          include: { examTerm: true, subject: true },
          orderBy: { examDate: "asc" },
        })
      : [],
    student
      ? prisma.examMark.findMany({
          where: { schoolId, studentId: student.id },
          include: { examSchedule: { include: { examTerm: true, subject: true } } },
        })
      : [],
    student && flags.hasOnlineExam
      ? prisma.onlineExam.findMany({
          where: { schoolId, classLevelId: student.section.classLevelId, isPublished: true },
          orderBy: { createdAt: "desc" },
        })
      : [],
    prisma.subject.findMany({ where: { schoolId }, select: { id: true, name: true } }),
  ]);

  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const initialTab = params.tab ?? "datesheet";

  return (
    <StudentExamsClient
      key={`${session.userId}-${initialTab}`}
      isCollege={flags.institutionType === "COLLEGE"}
      hasOnlineExam={flags.hasOnlineExam}
      initialTab={initialTab}
      studentName={student ? `${student.firstName} ${student.lastName}` : session.name}
      admissionNo={student?.admissionNumber ?? "N/A"}
      classLabel={student ? `${student.section.classLevel.name} (${student.section.name})` : "N/A"}
      schoolName={school.name}
      schedules={schedules.map((s) => ({
        id: s.id,
        termName: s.examTerm.name,
        subjectName: s.subject.name,
        examDate: s.examDate.toISOString(),
        startTime: "09:30 AM",
        room: "Main Hall",
        maxMarks: s.maxMarks,
      }))}
      marks={marks.map((m) => ({
        id: m.id,
        termName: m.examSchedule.examTerm.name,
        subjectName: m.examSchedule.subject.name,
        marksObtained: Number(m.totalMarks ?? 0),
        maxMarks: m.examSchedule.maxMarks,
        grade: m.grade,
      }))}
      onlineExams={onlineExams.map((e) => ({
        id: e.id,
        title: e.title,
        subjectName: subjectMap.get(e.subjectId) ?? "Online Exam",
        durationMins: e.durationMinutes,
        totalMarks: e.totalMarks,
        isPublished: e.isPublished,
      }))}
    />
  );
}
