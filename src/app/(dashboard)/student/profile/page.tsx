import { headers } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { getRequestOrigin } from "@/lib/host";
import { decryptField, maskAadhaar } from "@/lib/crypto";
import { StudentProfileClient } from "@/components/student/StudentProfileClient";

export default async function StudentProfilePage() {
  const { session, schoolId, school, student, flags } = await getStudentContext();
  const hdrs = await headers();
  const origin = getRequestOrigin(hdrs);
  const verifyUrl = `${origin}/verify/id/${session.userId}`;
  const qrImgUrl = `https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(verifyUrl)}`;

  const [userRecord, schoolMeta, classTeacher, attendanceRecords, pendingInvoices, issuedBooksCount, certificatesCount] =
    await Promise.all([
      prisma.user.findUnique({
        where: { id: session.userId },
        select: { phone: true, avatarUrl: true, twoFactorEnabled: true },
      }),
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { city: true, phone: true },
      }),
      student?.section.classTeacherId
        ? prisma.staffProfile.findUnique({
            where: { id: student.section.classTeacherId },
            include: { user: { select: { name: true } } },
          })
        : Promise.resolve(null),
      student
        ? prisma.attendanceRecord.findMany({
            where: { schoolId, studentId: student.id },
            select: { status: true },
            take: 120,
          })
        : Promise.resolve([]),
      student
        ? prisma.feeInvoice.findMany({
            where: { schoolId, studentId: student.id, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
            select: { totalAmount: true, paidAmount: true },
          })
        : Promise.resolve([]),
      prisma.libraryIssue.count({
        where: { schoolId, borrowerUserId: session.userId, status: "ISSUED" },
      }),
      student
        ? prisma.studentCertificate.count({ where: { schoolId, studentId: student.id } })
        : Promise.resolve(0),
    ]);

  const attTotal = attendanceRecords.length;
  const attPresent = attendanceRecords.filter((a) => a.status === "PRESENT" || a.status === "LATE").length;
  const attPct = attTotal > 0 ? Math.round((attPresent / attTotal) * 100) : 0;

  const pendingFeeAmount = pendingInvoices.reduce(
    (sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
    0
  );

  const hostelAlloc = student?.hostelAllocations?.[0] ?? null;
  const transportAlloc = !hostelAlloc ? student?.transport ?? null : null;
  const rawAadhaar = student?.aadhaarEncrypted ? decryptField(student.aadhaarEncrypted) : null;
  const maskedAadhaar = rawAadhaar ? maskAadhaar(rawAadhaar) : null;

  return (
    <StudentProfileClient
      data={{
        fullName: student ? `${student.firstName} ${student.lastName}` : session.name,
        email: session.email,
        phone: userRecord?.phone ?? "",
        twoFactorEnabled: Boolean(userRecord?.twoFactorEnabled),
        admissionNumber: student?.admissionNumber ?? "N/A",
        rollNumber: student?.rollNumber ?? null,
        admissionDate: student?.admissionDate
          ? new Date(student.admissionDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
          : null,
        dob: student?.dob
          ? new Date(student.dob).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
          : null,
        gender: student?.gender ?? "N/A",
        bloodGroup: student?.bloodGroup ?? "",
        address: student?.address ?? "",
        photoUrl: student?.photoUrl ?? userRecord?.avatarUrl ?? null,
        maskedAadhaar,
        status: student?.status ?? "ACTIVE",
        classLabel: student ? `${student.section.classLevel.name} (${student.section.name})` : "Student",
        academicYear: student?.section.academicYear.name ?? "Active Session",
        classTeacherName: classTeacher?.user.name ?? null,
        isCollege: flags.institutionType === "COLLEGE",
        schoolName: school.name,
        schoolLogoUrl: school.logoUrl ?? null,
        schoolPrimaryColor: school.primaryColor || "#dc2626",
        schoolCity: schoolMeta?.city ?? null,
        schoolPhone: schoolMeta?.phone ?? null,
        verifyUrl,
        qrImgUrl,
        attendanceSummary: { total: attTotal, presentOrLate: attPresent, pct: attPct },
        pendingFeeAmount,
        issuedBooksCount,
        certificatesCount,
        hostelInfo: hostelAlloc
          ? {
              blockName: hostelAlloc.room.blockName,
              roomNumber: hostelAlloc.room.roomNumber,
              bedNumber: hostelAlloc.bedNumber,
            }
          : null,
        transportInfo: transportAlloc
          ? {
              routeName: transportAlloc.route.routeName,
              vehicleNumber: transportAlloc.route.vehicleNumber,
              stopName: transportAlloc.stopName,
              pickupTime: transportAlloc.pickupTime,
            }
          : null,
        parents: (student?.parents ?? []).map((sp) => ({
          id: sp.id,
          name: sp.parent.user.name,
          relationship: sp.relationship,
          isPrimary: sp.isPrimary,
          phone: sp.parent.user.phone ?? "",
          email: sp.parent.user.email ?? "",
        })),
      }}
    />
  );
}
