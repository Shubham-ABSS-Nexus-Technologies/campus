import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/crypto";
import { InfirmaryClient } from "@/components/modules/InfirmaryClient";

export default async function InfirmaryPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "infirmary.view")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [students, records] = await Promise.all([
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: { section: { include: { classLevel: true } } },
      orderBy: { firstName: "asc" },
    }),
    prisma.medicalRecord.findMany({
      where: { schoolId },
      include: { student: { include: { section: { include: { classLevel: true } } } } },
      orderBy: { visitDate: "desc" },
      take: 30,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">School Infirmary &amp; Medical Desk</h1>
        <p className="text-sm text-slate-500">
          Log student infirmary visits with AES-256-GCM encrypted medical notes and parent alert flags.
        </p>
      </div>
      <InfirmaryClient
        students={students.map((s) => ({
          id: s.id,
          name: `${s.firstName} ${s.lastName} (${s.section.classLevel.name}-${s.section.name})`,
        }))}
        records={records.map((r) => ({
          id: r.id,
          studentName: `${r.student.firstName} ${r.student.lastName}`,
          className: `${r.student.section.classLevel.name}-${r.student.section.name}`,
          visitDate: r.visitDate.toISOString().slice(0, 10),
          symptoms: r.symptoms,
          treatment: r.treatment,
          notes: decryptField(r.notesEncrypted) ?? "",
          parentNotified: r.parentNotified,
        }))}
      />
    </div>
  );
}
