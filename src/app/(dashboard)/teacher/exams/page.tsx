import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherExamsClient } from "@/components/teacher/TeacherExamsClient";

export default async function TeacherExamsPage() {
  const { schoolId, flags } = await getTeacherContext();

  const [schedules, onlineExamCount] = await Promise.all([
    prisma.examSchedule.findMany({
      where: { schoolId },
      include: { examTerm: true, classLevel: true, subject: true },
      orderBy: { examDate: "asc" },
    }),
    flags.hasOnlineExam
      ? prisma.onlineExam.count({ where: { schoolId } })
      : 0,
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
    />
  );
}
