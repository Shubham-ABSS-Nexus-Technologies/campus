import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { ConcessionsClient } from "@/components/modules/ConcessionsClient";

export default async function AccountantConcessionsPage() {
  const session = await getSession();
  if (
    !session ||
    (session.role !== Role.ACCOUNTANT &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "fees.collect"))
  ) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [students, concessions] = await Promise.all([
    prisma.studentProfile.findMany({ where: { schoolId, status: "ACTIVE" }, orderBy: { firstName: "asc" } }),
    prisma.feeConcession.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" } }),
  ]);

  const stuMap = new Map(students.map((s) => [s.id, `${s.firstName} ${s.lastName} (${s.admissionNumber})`]));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Scholarships &amp; Fee Concessions</h1>
        <p className="text-sm text-slate-500">Manage merit, sibling, and staff-ward fee waivers.</p>
      </div>
      <ConcessionsClient
        students={students.map((s) => ({ id: s.id, name: `${s.firstName} ${s.lastName} (${s.admissionNumber})` }))}
        initialConcessions={concessions.map((c) => ({
          id: c.id,
          studentName: stuMap.get(c.studentId) ?? "Student",
          title: c.title,
          discountType: c.discountType,
          discountValue: c.discountValue,
          academicYear: c.academicYear,
        }))}
      />
    </div>
  );
}
