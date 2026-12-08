import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { CertificatesClient } from "@/components/modules/CertificatesClient";

export default async function AdminCertificatesPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [school, students, certificates] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId } }),
    prisma.studentProfile.findMany({
      where: { schoolId },
      include: { section: { include: { classLevel: true } } },
      orderBy: { firstName: "asc" },
    }),
    prisma.studentCertificate.findMany({
      where: { schoolId },
      include: { student: { include: { section: { include: { classLevel: true } } } } },
      orderBy: { issuedAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Official Certificates &amp; Student ID Cards</h1>
        <p className="text-sm text-slate-500">
          Generate Transfer Certificates (TC), Bonafide Certificates, and QR Student ID Cards with school branding.
        </p>
      </div>
      <CertificatesClient
        school={{
          name: school?.name ?? "Sunrise Public School",
          address: school?.address ?? "New Delhi",
          affiliationNo: school?.affiliationNo ?? "CBSE-2730999",
          principalSignature: school?.principalSignature ?? "Dr. Sunita Sharma (Principal)",
        }}
        students={students.map((s) => ({
          id: s.id,
          name: `${s.firstName} ${s.lastName}`,
          admissionNumber: s.admissionNumber,
          rollNumber: s.rollNumber,
          dob: s.dob.toISOString().slice(0, 10),
          className: `${s.section.classLevel.name} - ${s.section.name}`,
          bloodGroup: s.bloodGroup ?? "O+",
        }))}
        initialCertificates={certificates.map((c) => ({
          id: c.id,
          certificateNo: c.certificateNo,
          type: c.type,
          issuedAt: c.issuedAt.toISOString().slice(0, 10),
          studentName: `${c.student.firstName} ${c.student.lastName}`,
          admissionNumber: c.student.admissionNumber,
          dob: c.student.dob.toISOString().slice(0, 10),
          className: `${c.student.section.classLevel.name} - ${c.student.section.name}`,
          bloodGroup: c.student.bloodGroup ?? "O+",
          remarks: c.remarks ?? "",
        }))}
      />
    </div>
  );
}
