import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/crypto";
import { AdminStaffClient } from "@/components/modules/AdminStaffClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AdminStaffPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "hr.manage")) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [staff, classLevels, subjects, todayAtt, leaves] = await Promise.all([
    prisma.staffProfile.findMany({
      where: { schoolId },
      include: {
        user: { select: { id: true, name: true, email: true, role: true, isActive: true } },
        assignedSubjects: { include: { classLevel: true, subject: true } },
      },
      orderBy: { employeeCode: "asc" },
    }),
    prisma.classLevel.findMany({
      where: { schoolId, sections: { some: {} } },
      orderBy: { displayOrder: "asc" },
    }),
    prisma.subject.findMany({ where: { schoolId }, orderBy: { name: "asc" } }),
    prisma.staffAttendance.findMany({ where: { schoolId, date: today } }),
    prisma.leaveApplication.findMany({
      where: { schoolId, studentId: null },
      include: { applicant: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const attMap = new Map(todayAtt.map((a) => [a.staffId, a.status]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Staff, HR &amp; Attendance</h1>
          <p className="text-sm text-slate-500">
            Manage teaching &amp; non-teaching staff, subject allocations, daily staff attendance, and leave approvals.
          </p>
        </div>
        <BulkExcelImport type="staff" />
      </div>
      <AdminStaffClient
        initialStaff={staff.map((st) => ({
          id: st.id,
          userId: st.user.id,
          name: st.user.name,
          email: st.user.email,
          role: st.user.role,
          isActive: st.user.isActive,
          employeeCode: st.employeeCode,
          designation: st.designation,
          qualification: st.qualification ?? "",
          basicSalary: Number(decryptField(st.salaryEncrypted) ?? "45000"),
          todayStatus: attMap.get(st.id) ?? "PRESENT",
          allocations: st.assignedSubjects.map((a) => `${a.classLevel.name}: ${a.subject.name}`),
        }))}
        classLevels={classLevels}
        subjects={subjects}
        initialLeaves={leaves.map((l) => ({
          id: l.id,
          applicantName: l.applicant.name,
          fromDate: l.fromDate.toISOString().slice(0, 10),
          toDate: l.toDate.toISOString().slice(0, 10),
          reason: l.reason,
          status: l.status,
        }))}
      />
    </div>
  );
}
