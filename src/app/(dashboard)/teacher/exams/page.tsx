import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherExamsClient } from "@/components/teacher/TeacherExamsClient";

export default async function TeacherExamsPage() {
  const { schoolId, flags } = await getTeacherContext();

  const [schedules, onlineExamCount, marks, students] = await Promise.all([
    prisma.examSchedule.findMany({
      where: { schoolId },
      include: { examTerm: true, classLevel: true, subject: true },
      orderBy: { examDate: "asc" },
    }),
    flags.hasOnlineExam
      ? prisma.onlineExam.count({ where: { schoolId } })
      : 0,
    prisma.examMark.findMany({
      where: { schoolId },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, rollNumber: true } },
        examSchedule: { include: { examTerm: true, classLevel: true, subject: true } },
      },
      take: 300,
    }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: {
        section: { include: { classLevel: true } },
        attendanceRecords: { take: 30, orderBy: { date: "desc" } },
      },
      take: 150,
    }),
  ]);

  return (
    <TeacherExamsClient
      isCollege={flags.institutionType === "COLLEGE"}
      hasOnlineExam={flags.hasOnlineExam}
      onlineExamCount={onlineExamCount}
      schedules={schedules.map((s) => ({
        id: s.id,
        label: `${s.examTerm.name} — ${s.classLevel.name} · ${s.subject.name}`,
        theoryMax: s.theoryMaxMarks,
        practicalMax: s.practicalMaxMarks,
        examDate: s.examDate.toISOString(),
        termName: s.examTerm.name,
        className: s.classLevel.name,
        subjectName: s.subject.name,
      }))}
      marks={marks.map((m) => ({
        id: m.id,
        termName: m.examSchedule.examTerm.name,
        className: m.examSchedule.classLevel.name,
        subjectName: m.examSchedule.subject.name,
        studentId: m.studentId,
        studentName: `${m.student.firstName} ${m.student.lastName}`,
        rollNumber: m.student.rollNumber,
        marksObtained: Number(m.totalMarks ?? 0),
        maxMarks: m.examSchedule.maxMarks,
        grade: m.grade,
      }))}
      attendanceSummaries={students.map((st) => {
        const total = st.attendanceRecords.length;
        const present = st.attendanceRecords.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
        const pct = total > 0 ? Math.round((present / total) * 100) : 100;
        return {
          studentId: st.id,
          studentName: `${st.firstName} ${st.lastName}`,
          rollNumber: st.rollNumber,
          className: `${st.section.classLevel.name} - ${st.section.name}`,
          attendancePct: pct,
        };
      })}
    />
  );
}
