import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherExamsClient } from "@/components/teacher/TeacherExamsClient";

export default async function TeacherExamsPage() {
  const { schoolId, staff, flags } = await getTeacherContext();

  const assignedSectionIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.id) ?? []),
      ...(staff?.timetableSlots.map((s) => s.sectionId) ?? []),
    ])
  );
  const assignedClassIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.classLevelId) ?? []),
      ...(staff?.timetableSlots.map((s) => s.section.classLevelId) ?? []),
    ])
  );
  const assignedSubjectIds = Array.from(
    new Set(staff?.timetableSlots.map((s) => s.subjectId) ?? [])
  );

  const isClassTeacher = (staff?.classTeacherOf.length ?? 0) > 0;
  const scheduleWhere =
    assignedClassIds.length > 0
      ? isClassTeacher || assignedSubjectIds.length === 0
        ? { schoolId, classLevelId: { in: assignedClassIds } }
        : { schoolId, classLevelId: { in: assignedClassIds }, subjectId: { in: assignedSubjectIds } }
      : { schoolId };

  const studentWhere =
    assignedSectionIds.length > 0
      ? { schoolId, status: "ACTIVE" as const, sectionId: { in: assignedSectionIds } }
      : { schoolId, status: "ACTIVE" as const };

  const [schedules, onlineExamCount, marks, students, attGroups] = await Promise.all([
    prisma.examSchedule.findMany({
      where: scheduleWhere,
      include: { examTerm: true, classLevel: true, subject: true },
      orderBy: { examDate: "asc" },
    }),
    flags.hasOnlineExam
      ? prisma.onlineExam.count({ where: { schoolId } })
      : 0,
    prisma.examMark.findMany({
      where: {
        schoolId,
        ...(assignedClassIds.length > 0 ? { examSchedule: scheduleWhere } : {}),
      },
      include: {
        student: { select: { id: true, firstName: true, lastName: true, rollNumber: true } },
        examSchedule: { include: { examTerm: true, classLevel: true, subject: true } },
      },
    }),
    prisma.studentProfile.findMany({
      where: studentWhere,
      include: { section: { include: { classLevel: true } } },
      orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { rollNumber: "asc" }],
    }),
    prisma.attendanceRecord.groupBy({
      by: ["studentId", "status"],
      where: assignedSectionIds.length > 0 ? { schoolId, sectionId: { in: assignedSectionIds } } : { schoolId },
      _count: { _all: true },
    }),
  ]);

  const attStats = new Map<string, { total: number; present: number }>();
  for (const row of attGroups) {
    const cur = attStats.get(row.studentId) ?? { total: 0, present: 0 };
    cur.total += row._count._all;
    if (row.status === "PRESENT" || row.status === "LATE") {
      cur.present += row._count._all;
    }
    attStats.set(row.studentId, cur);
  }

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
        const stat = attStats.get(st.id);
        const pct = stat && stat.total > 0 ? Math.round((stat.present / stat.total) * 100) : 100;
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
