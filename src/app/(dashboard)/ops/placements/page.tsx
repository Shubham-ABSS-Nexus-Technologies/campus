import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { TpoPlacementsClient } from "@/components/modules/TpoPlacementsClient";

export default async function TpoPlacementsPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "placements.manage")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [drives, students] = await Promise.all([
    prisma.placementDrive.findMany({
      where: { schoolId },
      include: { applications: { orderBy: { appliedAt: "desc" } } },
      orderBy: { deadline: "asc" },
    }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } }, user: { select: { email: true } } },
      orderBy: { firstName: "asc" },
    }),
  ]);

  const studentMap = new Map(
    students.map((s) => [
      s.id,
      {
        name: `${s.firstName} ${s.lastName}`,
        admissionNumber: s.admissionNumber,
        batch: `${s.section.classLevel.name}-${s.section.name}`,
        email: s.user?.email ?? "",
      },
    ])
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Training &amp; Placement Cell (TPO)</h1>
        <p className="text-sm text-slate-500">
          Publish campus recruitment drives, review eligible students, and shortlist/select candidates.
        </p>
      </div>
      <TpoPlacementsClient
        drives={drives.map((d) => ({
          id: d.id,
          companyName: d.companyName,
          roleTitle: d.roleTitle,
          packageText: d.packageText,
          eligibility: d.eligibility,
          deadline: d.deadline.toISOString().slice(0, 10),
          isActive: d.isActive,
          applications: d.applications.map((a) => {
            const stu = studentMap.get(a.studentId);
            return {
              id: a.id,
              studentName: stu?.name ?? "Student",
              admissionNumber: stu?.admissionNumber ?? a.studentId,
              batch: stu?.batch ?? "Batch",
              status: a.status,
              appliedAt: a.appliedAt.toISOString().slice(0, 10),
            };
          }),
        }))}
        eligibleCount={students.length}
      />
    </div>
  );
}
