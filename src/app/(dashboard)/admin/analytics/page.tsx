import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getCachedSchoolById } from "@/lib/tenant-cache";
import { isModuleEnabledForTenant } from "@/lib/plan-config";
import { AdminAnalyticsClient } from "@/components/modules/AdminAnalyticsClient";

export default async function AdminAnalyticsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, attendance, examMarks, overdueInvoices] = await Promise.all([
    getCachedSchoolById(schoolId),
    prisma.attendanceRecord.findMany({
      where: { schoolId },
      select: {
        status: true,
        studentId: true,
        student: { select: { firstName: true, lastName: true } },
        section: { select: { name: true, classLevel: { select: { name: true } } } },
      },
    }),
    prisma.examMark.findMany({
      where: { schoolId },
      select: {
        totalMarks: true,
        isAbsent: true,
        examSchedule: {
          select: {
            maxMarks: true,
            passMarks: true,
            subject: { select: { name: true } },
          },
        },
      },
    }),
    prisma.feeInvoice.findMany({
      where: { schoolId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
      include: {
        student: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            section: { select: { name: true, classLevel: { select: { name: true } } } },
          },
        },
      },
      orderBy: { dueDate: "asc" },
    }),
  ]);

  const classAgg = new Map<string, { present: number; total: number }>();
  const studentAgg = new Map<string, { name: string; className: string; present: number; total: number }>();

  for (const r of attendance) {
    const cls = `${r.section.classLevel.name}-${r.section.name}`;
    const c = classAgg.get(cls) ?? { present: 0, total: 0 };
    c.total++;
    if (r.status === "PRESENT" || r.status === "LATE") c.present++;
    classAgg.set(cls, c);

    const s = studentAgg.get(r.studentId) ?? {
      name: `${r.student.firstName} ${r.student.lastName}`,
      className: cls,
      present: 0,
      total: 0,
    };
    s.total++;
    if (r.status === "PRESENT" || r.status === "LATE") s.present++;
    studentAgg.set(r.studentId, s);
  }

  const subjAgg = new Map<string, { pctSum: number; passed: number; total: number }>();
  for (const m of examMarks) {
    const subj = m.examSchedule.subject.name;
    const s = subjAgg.get(subj) ?? { pctSum: 0, passed: 0, total: 0 };
    const obt = Number(m.totalMarks ?? 0);
    const pct = m.examSchedule.maxMarks > 0 ? (obt / m.examSchedule.maxMarks) * 100 : 0;
    s.pctSum += pct;
    s.total++;
    if (!m.isAbsent && obt >= m.examSchedule.passMarks) s.passed++;
    subjAgg.set(subj, s);
  }

  const nowMs = Date.now();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Principal Analytics &amp; Defaulter Center</h1>
        <p className="text-sm text-slate-500">
          Attendance health, subject-wise academic outcomes, and overdue fee collection actions.
        </p>
      </div>
      <AdminAnalyticsClient
        remindersEnabled={isModuleEnabledForTenant(school, "ONLINE_PAYMENTS")}
        classAttendance={Array.from(classAgg.entries()).map(([className, v]) => ({
          className,
          pct: Math.round((v.present / v.total) * 100),
        }))}
        lowAttendanceStudents={Array.from(studentAgg.entries())
          .map(([id, v]) => ({ id, name: v.name, className: v.className, pct: Math.round((v.present / v.total) * 100) }))
          .filter((s) => s.pct < 75)}
        subjectPerformance={Array.from(subjAgg.entries()).map(([subject, v]) => ({
          subject,
          avgPct: Math.round(v.pctSum / v.total),
          passRate: Math.round((v.passed / v.total) * 100),
        }))}
        defaulters={overdueInvoices.map((inv) => ({
          invoiceId: inv.id,
          studentId: inv.student.id,
          studentName: `${inv.student.firstName} ${inv.student.lastName}`,
          className: `${inv.student.section.classLevel.name}-${inv.student.section.name}`,
          invoiceNumber: inv.invoiceNumber,
          dueAmount: Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
          daysOverdue: Math.max(0, Math.floor((nowMs - new Date(inv.dueDate).getTime()) / 86400000)),
        }))}
      />
    </div>
  );
}
