import { CredentialDeliveryMode, DeliveryStatus, Gender, Role } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { checkStudentSeatLimit } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { loadSchoolContactSets, normalizeEmail, normalizePhone } from "@/lib/user-uniqueness";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";
import { deliverAccountCredentials } from "@/lib/credential-delivery";

/**
 * Bulk CSV Student Import
 * Expected CSV header: firstName,lastName,email,dob,gender,bloodGroup
 */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { sectionId, csvText } = await req.json();

    if (!sectionId || !csvText) {
      return NextResponse.json({ error: "sectionId and csvText are required" }, { status: 400 });
    }

    const section = await prisma.section.findFirst({
      where: { id: sectionId, schoolId },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    const lines = String(csvText)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json({ error: "CSV must include header + at least 1 row" }, { status: 400 });
    }

    const dataRows = lines.slice(1);
    const seatCheck = await checkStudentSeatLimit(schoolId, dataRows.length);
    if (!seatCheck.allowed) {
      return NextResponse.json({ error: seatCheck.message }, { status: 402 });
    }

    let importedCount = 0;
    const errors: string[] = [];
    let emailSent = 0;
    let emailFailed = 0;
    let whatsappSent = 0;
    let whatsappFailed = 0;

    const [school, { emailSet, phoneSet }, lastRollAgg] = await Promise.all([
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { name: true, slug: true, credentialDeliveryMode: true },
      }),
      loadSchoolContactSets(prisma, schoolId),
      prisma.studentProfile.aggregate({
        where: { schoolId, sectionId: section.id },
        _max: { rollNumber: true },
      }),
    ]);
    const loginUrl = school
      ? buildSubdomainUrl(school.slug, "/login", getRequestHost(req.headers))
      : undefined;
    let nextRoll = (lastRollAgg._max.rollNumber ?? 0) + 1;
    let totalCount = await prisma.studentProfile.count({ where: { schoolId } });

    for (let i = 0; i < dataRows.length; i++) {
      const cols = dataRows[i].split(",").map((c) => c.trim());
      const [firstName, lastName, emailRaw, dob, genderRaw, bloodGroup, phoneRaw] = cols;
      const email = normalizeEmail(emailRaw);
      const trimmedPhone = phoneRaw ? phoneRaw.trim() : null;
      const phoneKey = normalizePhone(trimmedPhone);
      if (!firstName || !lastName || !email || !dob) {
        errors.push(`Row ${i + 2}: Missing required columns`);
        continue;
      }

      if (emailSet.has(email)) {
        errors.push(`Row ${i + 2}: Duplicate email (${email}) already exists in this school`);
        continue;
      }
      if (phoneKey && phoneSet.has(phoneKey)) {
        errors.push(`Row ${i + 2}: Duplicate phone (${trimmedPhone}) already exists in this school`);
        continue;
      }

      const gender: Gender =
        genderRaw?.toUpperCase() === "FEMALE"
          ? Gender.FEMALE
          : genderRaw?.toUpperCase() === "OTHER"
          ? Gender.OTHER
          : Gender.MALE;

      const tempPassword = generateTempPassword();
      const passwordHash = await hashPassword(tempPassword);

      try {
        const created = await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              schoolId,
              email,
              phone: trimmedPhone,
              name: `${firstName} ${lastName}`,
              passwordHash,
              mustChangePassword: true,
              role: Role.STUDENT,
            },
          });

          totalCount += 1;
          const admNo = `ADM-${new Date().getFullYear()}-${String(totalCount).padStart(4, "0")}`;

          return tx.studentProfile.create({
            data: {
              schoolId,
              userId: user.id,
              academicYearId: section.academicYearId,
              sectionId: section.id,
              admissionNumber: admNo,
              rollNumber: nextRoll++,
              firstName,
              lastName,
              dob: new Date(dob),
              gender,
              bloodGroup: bloodGroup || null,
            },
          });
        });
        emailSet.add(email);
        if (phoneKey) phoneSet.add(phoneKey);
        importedCount += 1;

        const delivery = await deliverAccountCredentials({
          schoolId,
          schoolName: school?.name ?? "CampusCore",
          loginUrl,
          credentialDeliveryMode: school?.credentialDeliveryMode ?? CredentialDeliveryMode.EMAIL,
          recipientName: `${firstName} ${lastName}`,
          email,
          phone: trimmedPhone,
          roleLabel: "Student",
          tempPassword,
          studentId: created.id,
          userId: created.userId,
          trigger: "STUDENT_CSV_IMPORT",
        });
        if (delivery.email?.status === DeliveryStatus.SENT) emailSent += 1;
        if (delivery.email?.status === DeliveryStatus.FAILED) emailFailed += 1;
        if (delivery.whatsapp?.status === DeliveryStatus.SENT) whatsappSent += 1;
        if (delivery.whatsapp?.status === DeliveryStatus.FAILED) whatsappFailed += 1;
      } catch {
        errors.push(`Row ${i + 2}: Duplicate contact (${email}) or invalid date`);
      }
    }

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "STUDENTS_CSV_IMPORTED",
      entityId: section.id,
      newData: { importedCount, errorCount: errors.length },
    });

    return NextResponse.json({
      importedCount,
      errors,
      deliverySummary: { emailSent, emailFailed, whatsappSent, whatsappFailed },
    });
  } catch {
    return NextResponse.json({ error: "Import failed" }, { status: 400 });
  }
}
