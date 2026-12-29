import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { computeStudentResultSummary } from "@/lib/grading";
import { ResultsViewerClient } from "@/components/modules/ResultsViewerClient";
import type { ReportCardData } from "@/components/pdf/NepReportCardModal";

export default async function ParentResultsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const parent = await prisma.parentProfile.findFirst({
    where: { schoolId, userId: session.userId },
    include: { children: true },
  });
  const studentIds = parent?.children.map((c) => c.studentId) ?? [];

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
        include: { section: { include: { classLevel: true } }, attendanceRecords: true },
      });
      if (!student) continue;

      const marks = await prisma.examMark.findMany({
        where: { schoolId, studentId, examSchedule: { examTermId: term.id } },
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
      const attPresent = student.attendanceRecords.filter(
        (a) => a.status === "PRESENT" || a.status === "LATE"
      ).length;
      const realAttendancePct = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 100;

      reports.push({
        schoolName: session.schoolName ?? "CampusCore School",
        termName: term.name,
        academicYear: term.academicYear.name,
        studentName: `${student.firstName} ${student.lastName}`,
        admissionNumber: student.admissionNumber,
        rollNumber: student.rollNumber,
        className: `${student.section.classLevel.name} - ${student.section.name}`,
        attendancePct: realAttendancePct,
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Ward Report Cards (NEP 2020)</h1>
        <p className="text-sm text-slate-500">Download official CBSE/ICSE-style holistic progress cards.</p>
      </div>
      <ResultsViewerClient reports={reports} />
    </div>
  );
}
