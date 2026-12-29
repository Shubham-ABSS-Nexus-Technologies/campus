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

  const [classLevels, students, concessions] = await Promise.all([
    prisma.classLevel.findMany({ where: { schoolId }, orderBy: { displayOrder: "asc" } }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } } },
      orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { firstName: "asc" }],
    }),
    prisma.feeConcession.findMany({ where: { schoolId }, orderBy: { createdAt: "desc" } }),
  ]);

  const stuMap = new Map(
    students.map((s) => [
      s.id,
      {
        fullName: `${s.firstName} ${s.lastName}`,
        admissionNumber: s.admissionNumber,
        classLevelId: s.section.classLevelId,
        className: `${s.section.classLevel.name}-${s.section.name}`,
      },
    ])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Scholarships &amp; Fee Concessions</h1>
        <p className="text-sm text-slate-500">
          Search students by ERP / Admission #, Class, or Name to manage merit, sibling, and staff-ward fee waivers.
        </p>
      </div>
      <ConcessionsClient
        classLevels={classLevels.map((c) => ({ id: c.id, name: c.name }))}
        students={students.map((s) => ({
          id: s.id,
          name: `${s.firstName} ${s.lastName}`,
          admissionNumber: s.admissionNumber,
          rollNumber: s.rollNumber,
          classLevelId: s.section.classLevelId,
          className: `${s.section.classLevel.name}-${s.section.name}`,
        }))}
        initialConcessions={concessions.map((c) => {
          const stu = stuMap.get(c.studentId);
          return {
            id: c.id,
            studentId: c.studentId,
            studentName: stu?.fullName ?? "Student",
            admissionNumber: stu?.admissionNumber ?? "",
            classLevelId: stu?.classLevelId ?? "",
            className: stu?.className ?? "",
            title: c.title,
            discountType: c.discountType,
            discountValue: c.discountValue,
            academicYear: c.academicYear,
          };
        })}
      />
    </div>
  );
}
