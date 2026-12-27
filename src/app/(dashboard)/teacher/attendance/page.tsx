import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherAttendanceClient } from "@/components/teacher/TeacherAttendanceClient";

export default async function TeacherAttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const { schoolId, flags } = await getTeacherContext();

  const [schoolSettings, sections, subjects, history, leaves] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { attendanceMode: true },
    }),
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.subject.findMany({
      where: { schoolId },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.attendanceRecord.findMany({
      where: { schoolId },
      include: {
        student: { select: { firstName: true, lastName: true } },
        section: { include: { classLevel: true } },
        subject: { select: { name: true } },
      },
      orderBy: { date: "desc" },
      take: 80,
    }),
    prisma.leaveApplication.findMany({
      where: { schoolId, studentId: { not: null } },
      include: {
        applicant: { select: { name: true } },
        student: { select: { firstName: true, lastName: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);

  return (
    <TeacherAttendanceClient
      key={params.tab ?? "mark"}
      isCollege={flags.institutionType === "COLLEGE"}
      attendanceMode={schoolSettings?.attendanceMode === "SUBJECT_WISE" ? "SUBJECT_WISE" : "DAILY"}
      initialTab={params.tab ?? "mark"}
      sections={sections.map((s) => ({
        id: s.id,
        label: `${s.classLevel.name} - ${s.name}`,
      }))}
      subjects={subjects}
      defaultSectionId={params.sectionId}
      history={history.map((h) => ({
        id: h.id,
        date: h.date.toISOString(),
        studentName: `${h.student.firstName} ${h.student.lastName}`,
        sectionLabel: `${h.section.classLevel.name} - ${h.section.name}`,
        subjectName: h.subject?.name ?? null,
        status: h.status,
        lateMinutes: h.lateMinutes ?? null,
        remarks: h.remarks,
      }))}
      initialLeaves={leaves.map((l) => ({
        id: l.id,
        studentName: l.student ? `${l.student.firstName} ${l.student.lastName}` : l.applicant.name,
        applicantName: l.applicant.name,
        fromDate: l.fromDate.toISOString(),
        toDate: l.toDate.toISOString(),
        reason: l.reason,
        status: l.status,
      }))}
    />
  );
}
