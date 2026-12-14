import { prisma } from "@/lib/prisma";
import { getParentContext } from "@/lib/parent-context";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";
import { StudentExamsClient } from "@/components/student/StudentExamsClient";

export default async function ParentExamsPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { schoolId, school, children, activeChild, flags } = await getParentContext();

  const [schedules, marks] = await Promise.all([
    activeChild
      ? prisma.examSchedule.findMany({
          where: { schoolId, classLevelId: activeChild.section.classLevelId },
          include: { examTerm: true, subject: true },
          orderBy: { examDate: "asc" },
        })
      : [],
    activeChild
      ? prisma.examMark.findMany({
          where: { schoolId, studentId: activeChild.id },
          include: { examSchedule: { include: { examTerm: true, subject: true } } },
        })
      : [],
  ]);

  const initialTab = params.tab ?? "results";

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

      <StudentExamsClient
        key={`${activeChild?.id ?? "none"}-${initialTab}`}
        isCollege={flags.institutionType === "COLLEGE"}
        hasOnlineExam={false}
        initialTab={initialTab}
        studentName={activeChild ? `${activeChild.firstName} ${activeChild.lastName}` : "Student"}
        admissionNo={activeChild?.admissionNumber ?? "N/A"}
        classLabel={
          activeChild
            ? `${activeChild.section.classLevel.name} (${activeChild.section.name})`
            : "N/A"
        }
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
        onlineExams={[]}
      />
    </div>
  );
}
