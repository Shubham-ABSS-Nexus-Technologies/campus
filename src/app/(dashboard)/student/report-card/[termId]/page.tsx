import { redirect, notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { PrintButton } from "@/components/student/PrintButton";

function computeGrade(pct: number): string {
  if (pct >= 91) return "A1";
  if (pct >= 81) return "A2";
  if (pct >= 71) return "B1";
  if (pct >= 61) return "B2";
  if (pct >= 51) return "C1";
  if (pct >= 41) return "C2";
  if (pct >= 33) return "D";
  return "E";
}

export default async function StudentReportCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ termId: string }>;
  searchParams: Promise<{ studentId?: string }>;
}) {
  const session = await getSession();
  if (
    !session ||
    (session.role !== Role.STUDENT &&
      session.role !== Role.PARENT &&
      session.role !== Role.SCHOOL_ADMIN)
  ) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);
  const { termId } = await params;
  const sp = await searchParams;

  let student = null;
  if (session.role === Role.STUDENT) {
    student = await prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: { section: { include: { classLevel: true, academicYear: true } } },
    });
  } else if (session.role === Role.PARENT) {
    student = await prisma.studentProfile.findFirst({
      where: {
        schoolId,
        ...(sp.studentId ? { id: sp.studentId } : {}),
        parents: { some: { parent: { schoolId, userId: session.userId } } },
      },
      include: { section: { include: { classLevel: true, academicYear: true } } },
    });
  } else if (sp.studentId) {
    student = await prisma.studentProfile.findFirst({
      where: { schoolId, id: sp.studentId },
      include: { section: { include: { classLevel: true, academicYear: true } } },
    });
  } else {
    student = await prisma.studentProfile.findFirst({
      where: { schoolId },
      include: { section: { include: { classLevel: true, academicYear: true } } },
    });
  }

  if (!student) notFound();

  const [school, term, marks, attendance] = await Promise.all([
    prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, address: true, city: true, board: true, logoUrl: true },
    }),
    prisma.examTerm.findFirst({
      where: { id: termId, schoolId },
    }),
    prisma.examMark.findMany({
      where: {
        schoolId,
        studentId: student.id,
        examSchedule: { examTermId: termId },
      },
      include: {
        examSchedule: { include: { subject: true } },
      },
      orderBy: { examSchedule: { examDate: "asc" } },
    }),
    prisma.attendanceRecord.findMany({
      where: { schoolId, studentId: student.id },
      select: { status: true },
    }),
  ]);

  if (!term || !school) notFound();

  const totalObtained = marks.reduce((s, m) => s + Number(m.totalMarks ?? 0), 0);
  const totalMax = marks.reduce((s, m) => s + m.examSchedule.maxMarks, 0);
  const overallPct = totalMax > 0 ? Math.round((totalObtained / totalMax) * 1000) / 10 : 0;

  const totalAtt = attendance.length;
  const presentAtt = attendance.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attPct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Official Report Card</h1>
          <p className="text-xs text-slate-500">{term.name}</p>
        </div>
        <PrintButton label="Print / Save PDF" />
      </div>

      <div className="rounded-2xl border-2 border-slate-800 bg-white p-8 shadow-sm space-y-6 print:border print:shadow-none">
        <div className="flex items-center justify-between border-b-2 border-slate-200 pb-5">
          <div className="flex items-center gap-4">
            {school.logoUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={school.logoUrl} alt={school.name} className="h-16 w-16 rounded-full border border-slate-200 bg-white p-1 object-contain" />
            )}
            <div>
              <h2 className="text-2xl font-extrabold text-slate-900">{school.name}</h2>
              <p className="text-xs text-slate-600">
                {school.address ?? school.city ?? "India"} · Affiliated to {school.board}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs font-bold uppercase tracking-wider text-red-700">Academic Report Card</p>
            <p className="text-sm font-semibold text-slate-900">{term.name}</p>
            <p className="text-xs text-slate-500">Session: {student.section.academicYear.name}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 rounded-xl bg-slate-50 p-4 text-xs">
          <div><span className="text-slate-500">Student Name:</span><p className="font-bold text-slate-900">{student.firstName} {student.lastName}</p></div>
          <div><span className="text-slate-500">Admission No:</span><p className="font-bold text-slate-900">{student.admissionNumber}</p></div>
          <div><span className="text-slate-500">Class / Section:</span><p className="font-bold text-slate-900">{student.section.classLevel.name} - {student.section.name}</p></div>
          <div><span className="text-slate-500">Roll Number:</span><p className="font-bold text-slate-900">{student.rollNumber}</p></div>
        </div>

        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-100 text-xs uppercase text-slate-700">
              <th className="p-2.5 text-left">Subject</th>
              <th className="p-2.5 text-right">Max Marks</th>
              <th className="p-2.5 text-right">Passing</th>
              <th className="p-2.5 text-right">Obtained</th>
              <th className="p-2.5 text-center">Grade</th>
              <th className="p-2.5 text-center">Result</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {marks.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-500">
                  No marks entered for this examination term yet.
                </td>
              </tr>
            ) : (
              marks.map((m) => {
                const obt = Number(m.totalMarks ?? 0);
                const max = m.examSchedule.maxMarks;
                const pass = m.examSchedule.passMarks;
                const pct = max > 0 ? (obt / max) * 100 : 0;
                const passed = !m.isAbsent && obt >= pass;
                return (
                  <tr key={m.id}>
                    <td className="p-2.5 font-medium text-slate-900">{m.examSchedule.subject.name}</td>
                    <td className="p-2.5 text-right">{max}</td>
                    <td className="p-2.5 text-right">{pass}</td>
                    <td className="p-2.5 text-right font-semibold">{m.isAbsent ? "AB" : obt}</td>
                    <td className="p-2.5 text-center font-semibold">{m.grade ?? computeGrade(pct)}</td>
                    <td className={`p-2.5 text-center font-semibold ${passed ? "text-emerald-700" : "text-red-600"}`}>
                      {passed ? "PASS" : "FAIL"}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        <div className="grid grid-cols-3 gap-4 rounded-xl border border-slate-200 p-4 text-center text-sm">
          <div>
            <p className="text-xs text-slate-500">Total Marks</p>
            <p className="font-bold text-slate-900">{totalObtained} / {totalMax}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Overall Percentage</p>
            <p className="font-bold text-indigo-700">{overallPct}%</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Attendance</p>
            <p className="font-bold text-emerald-700">{attPct}% ({presentAtt}/{totalAtt || 0})</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 pt-10 text-center text-xs text-slate-600">
          <div className="border-t border-slate-400 pt-2">Class Teacher Signature</div>
          <div className="border-t border-slate-400 pt-2">Principal Signature &amp; School Seal</div>
        </div>
      </div>
    </div>
  );
}
