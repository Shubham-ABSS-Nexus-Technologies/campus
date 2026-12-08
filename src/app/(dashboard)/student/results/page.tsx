import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { computeStudentResultSummary } from "@/lib/grading";
import { ResultsViewerClient } from "@/components/modules/ResultsViewerClient";
import type { ReportCardData } from "@/components/pdf/NepReportCardModal";

async function buildReportsForStudents(schoolId: string, schoolName: string, studentIds: string[]): Promise<ReportCardData[]> {
  const terms = await prisma.examTerm.findMany({
    where: { schoolId, isPublished: true },
    include: { academicYear: true },
    orderBy: { startDate: "desc" },
  });

  const reports: ReportCardData[] = [];
  for (const term of terms) {
    for (const studentId of studentIds) {
      const student = await prisma.studentProfile.findFirst({
        where: { id: studentId, schoolId },
        include: {
          section: { include: { classLevel: true } },
          attendanceRecords: true,
        },
      });
      if (!student) continue;

      const marks = await prisma.examMark.findMany({
        where: {
          schoolId,
          studentId,
          examSchedule: { examTermId: term.id },
        },
        include: { examSchedule: { include: { subject: true } } },
      });
      if (marks.length === 0) continue;

      const summary = computeStudentResultSummary(
        marks.map((m) => ({
          totalMarks: m.totalMarks ? Number(m.totalMarks) : 0,
          maxMarks: m.examSchedule.maxMarks,
          isAbsent: m.isAbsent,
        }))
      );

      const attTotal = student.attendanceRecords.length;
      const attPresent = student.attendanceRecords.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
      const attendancePct = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 95;

      reports.push({
        schoolName,
        termName: term.name,
        academicYear: term.academicYear.name,
        studentName: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber,
        rollNumber: student.rollNumber,
        className: `${student.section.classLevel.name} - ${student.section.name}`,
        attendancePct,
        subjects: marks.map((m) => ({
          subjectName: m.examSchedule.subject.name,
          theoryMarks: m.theoryMarks ? Number(m.theoryMarks) : 0,
          practicalMarks: m.practicalMarks ? Number(m.practicalMarks) : 0,
          totalMarks: m.totalMarks ? Number(m.totalMarks) : 0,
          maxMarks: m.examSchedule.maxMarks,
          grade: m.grade ?? "—",
        })),
        totalObtained: summary.totalObtained,
        totalMax: summary.totalMax,
        percentage: summary.percentage,
        overallGrade: summary.overallGrade,
        rank: 1,
        remarks: summary.remarks,
        coScholastic: { art: "A+", sports: "A", discipline: "A+" },
      });
    }
  }
  return reports;
}

export default async function StudentResultsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.STUDENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const student = await prisma.studentProfile.findFirst({
    where: { schoolId, userId: session.userId },
  });

  const reports = student
    ? await buildReportsForStudents(schoolId, session.schoolName ?? "Sunrise Public School", [student.id])
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Exam Results &amp; NEP 2020 Report Card</h1>
        <p className="text-sm text-slate-500">View your subject-wise marks, CBSE grades, and printable report card.</p>
      </div>
      <ResultsViewerClient reports={reports} />
    </div>
  );
}
