import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentAttendanceClient } from "@/components/student/StudentAttendanceClient";

export default async function StudentAttendancePage() {
  const { schoolId, student } = await getStudentContext();

  const records = student
    ? await prisma.attendanceRecord.findMany({
        where: { schoolId, studentId: student.id },
        include: { subject: { select: { name: true } } },
        orderBy: { date: "desc" },
        take: 150,
      })
    : [];

  return (
    <StudentAttendanceClient
      records={records.map((r) => ({
        id: r.id,
        date: r.date.toISOString(),
        status: r.status,
        lateMinutes: r.lateMinutes ?? null,
        subjectName: r.subject?.name ?? null,
        remarks: r.remarks ?? null,
      }))}
    />
  );
}
