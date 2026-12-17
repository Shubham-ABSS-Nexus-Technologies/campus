import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { PromotionWizardClient } from "@/components/modules/PromotionWizardClient";

export default async function AdminPromotionPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [sections, students] = await Promise.all([
    prisma.section.findMany({
      where: { schoolId },
      include: { classLevel: true, academicYear: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      orderBy: { rollNumber: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Academic Year Promotion &amp; Rollover</h1>
        <p className="text-sm text-slate-500">
          Promote students to the next class or graduate final-year batches to the Alumni Directory.
        </p>
      </div>
      <PromotionWizardClient
        sections={sections.map((s) => ({
          id: s.id,
          label: `${s.classLevel.name} - ${s.name} (${s.academicYear.name})`,
        }))}
        students={students.map((st) => ({
          id: st.id,
          name: `${st.firstName} ${st.lastName}`,
          admissionNumber: st.admissionNumber,
          rollNumber: st.rollNumber,
          sectionId: st.sectionId,
        }))}
      />
    </div>
  );
}
