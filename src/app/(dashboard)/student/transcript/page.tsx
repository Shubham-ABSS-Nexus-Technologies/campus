import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { PrintButton } from "@/components/student/PrintButton";

function gradePoint(pct: number): { grade: string; gp: number } {
  if (pct >= 90) return { grade: "O", gp: 10 };
  if (pct >= 80) return { grade: "A+", gp: 9 };
  if (pct >= 70) return { grade: "A", gp: 8 };
  if (pct >= 60) return { grade: "B+", gp: 7 };
  if (pct >= 50) return { grade: "B", gp: 6 };
  if (pct >= 40) return { grade: "C", gp: 5 };
  return { grade: "F", gp: 0 };
}

export default async function StudentTranscriptPage() {
  const { schoolId, school, student } = await getStudentContext();

  const marks = student
    ? await prisma.examMark.findMany({
        where: { schoolId, studentId: student.id },
        include: { examSchedule: { include: { subject: true, examTerm: true } } },
        orderBy: { createdAt: "desc" },
      })
    : [];

  const rows = marks.map((m) => {
    const obt = Number(m.totalMarks ?? 0);
    const max = m.examSchedule.maxMarks || 100;
    const pct = (obt / max) * 100;
    const { grade, gp } = gradePoint(pct);
    return {
      id: m.id,
      term: m.examSchedule.examTerm.name,
      subject: m.examSchedule.subject.name,
      code: m.examSchedule.subject.code,
      credits: 4,
      obt,
      max,
      grade,
      gp,
    };
  });

  const totalCredits = rows.reduce((s, r) => s + r.credits, 0);
  const sgpa =
    totalCredits > 0
      ? Math.round((rows.reduce((s, r) => s + r.gp * r.credits, 0) / totalCredits) * 100) / 100
      : 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academic Transcript &amp; SGPA / CGPA</h1>
          <p className="text-sm text-slate-500">Credit-weighted 10-point semester grade sheet.</p>
        </div>
        <PrintButton label="Print Transcript" />
      </div>

      <div className="rounded-2xl border-2 border-slate-800 bg-white p-8 shadow-sm space-y-6 print:border print:shadow-none">
        <div className="flex items-center justify-between border-b-2 border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-extrabold text-slate-900">{school.name}</h2>
            <p className="text-xs text-slate-500">
              {student ? `${student.firstName} ${student.lastName} · ${student.admissionNumber} · ${student.section.classLevel.name}` : "Student Transcript"}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs uppercase font-bold text-indigo-700">Weighted SGPA / CGPA</p>
            <p className="text-2xl font-extrabold text-slate-900">{sgpa.toFixed(2)} / 10.0</p>
          </div>
        </div>

        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-y border-slate-300 bg-slate-100 text-xs uppercase text-slate-700">
              <th className="p-2.5 text-left">Term</th>
              <th className="p-2.5 text-left">Subject</th>
              <th className="p-2.5 text-right">Credits</th>
              <th className="p-2.5 text-right">Marks</th>
              <th className="p-2.5 text-center">Grade</th>
              <th className="p-2.5 text-right">Grade Point</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {rows.length === 0 ? (
              <tr><td colSpan={6} className="p-6 text-center text-slate-500">No graded marks recorded yet.</td></tr>
            ) : (
              rows.map((r) => (
                <tr key={r.id}>
                  <td className="p-2.5 text-xs text-slate-600">{r.term}</td>
                  <td className="p-2.5 font-medium text-slate-900">{r.subject} ({r.code})</td>
                  <td className="p-2.5 text-right">{r.credits}</td>
                  <td className="p-2.5 text-right">{r.obt} / {r.max}</td>
                  <td className="p-2.5 text-center font-bold">{r.grade}</td>
                  <td className="p-2.5 text-right font-semibold">{r.gp}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
