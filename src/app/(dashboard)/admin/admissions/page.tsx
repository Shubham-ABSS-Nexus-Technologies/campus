import { redirect } from "next/navigation";
import { DeliveryChannel, DeliveryStatus } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField, maskAadhaar } from "@/lib/crypto";
import { AdmissionsDirectoryClient } from "@/components/modules/AdmissionsDirectoryClient";

export default async function AdminAdmissionsPage() {
  const session = await getSession();
  if (!session || (!hasActivePermission(session, "admissions.manage") && session.activeRoleCode !== "RECEPTIONIST")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [enquiries, students, sections, school, failedEmailLogs, failedWhatsappLogs] =
    await Promise.all([
      prisma.admissionEnquiry.findMany({
        where: { schoolId },
        include: { applyingForClass: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.studentProfile.findMany({
        where: { schoolId },
        include: {
          section: { include: { classLevel: true } },
          user: { select: { email: true } },
        },
        orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { rollNumber: "asc" }],
      }),
      prisma.section.findMany({
        where: { schoolId },
        include: { classLevel: true },
        orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
      }),
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { credentialDeliveryMode: true },
      }),
      prisma.credentialDeliveryLog.findMany({
        where: {
          schoolId,
          channel: DeliveryChannel.EMAIL,
          status: DeliveryStatus.FAILED,
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.credentialDeliveryLog.findMany({
        where: {
          schoolId,
          channel: DeliveryChannel.WHATSAPP,
          status: DeliveryStatus.FAILED,
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
    ]);

  const sanitizedStudents = students.map((s) => ({
    id: s.id,
    admissionNumber: s.admissionNumber,
    rollNumber: s.rollNumber,
    firstName: s.firstName,
    lastName: s.lastName,
    gender: s.gender,
    bloodGroup: s.bloodGroup,
    status: s.status,
    email: s.user.email,
    className: `${s.section.classLevel.name} - ${s.section.name}`,
    sectionId: s.sectionId,
    maskedAadhaar: maskAadhaar(decryptField(s.aadhaarEncrypted)),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admissions & Student Directory</h1>
        <p className="text-sm text-slate-500">
          Process enquiries, enroll students with auto roll numbers, or bulk import via CSV.
        </p>
      </div>
      <AdmissionsDirectoryClient
        initialEnquiries={enquiries.map((e) => ({
          id: e.id,
          studentName: e.studentName,
          dob: e.dob.toISOString().slice(0, 10),
          gender: e.gender,
          parentName: e.parentName,
          parentPhone: e.parentPhone,
          parentEmail: e.parentEmail,
          status: e.status,
          className: e.applyingForClass.name,
        }))}
        initialStudents={sanitizedStudents}
        sections={sections.map((s) => ({
          id: s.id,
          label: `${s.classLevel.name} - ${s.name}`,
        }))}
        credentialDeliveryMode={school?.credentialDeliveryMode ?? "EMAIL"}
        initialFailedEmails={failedEmailLogs.map((l) => ({
          id: l.id,
          recipientName: l.recipientName,
          email: l.email,
          phone: l.phone,
          errorReason: l.errorReason,
          trigger: l.trigger,
          createdAt: l.createdAt.toISOString(),
        }))}
        initialFailedWhatsapps={failedWhatsappLogs.map((l) => ({
          id: l.id,
          recipientName: l.recipientName,
          email: l.email,
          phone: l.phone,
          errorReason: l.errorReason,
          trigger: l.trigger,
          createdAt: l.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
