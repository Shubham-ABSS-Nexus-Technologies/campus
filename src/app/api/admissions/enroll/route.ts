import { NextRequest, NextResponse } from "next/server";
import { CredentialDeliveryMode, Gender, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { checkStudentSeatLimit } from "@/lib/plan-limits";
import { generateScheduleInvoices } from "@/lib/fee-billing";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";
import { deliverAccountCredentials } from "@/lib/credential-delivery";

const enrollSchema = z.object({
  enquiryId: z.string().trim().max(64).optional(),
  sectionId: z.string().trim().min(1).max(64),
  firstName: z.string().trim().min(1).max(100),
  lastName: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(20).optional().or(z.literal("")),
  dob: z.string().trim().min(1).max(32),
  admissionDate: z.string().trim().max(32).optional(),
  gender: z.nativeEnum(Gender),
  bloodGroup: z.string().trim().max(20).optional(),
  aadhaar: z.string().trim().max(20).optional(),
  address: z.string().trim().max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = enrollSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const normalizedEmail = normalizeEmail(d.email);
    const trimmedPhone = d.phone?.trim() || null;

    const tempPassword = generateTempPassword();
    const [section, seatCheck, contactConflict, school, passwordHash] = await Promise.all([
      prisma.section.findFirst({ where: { id: d.sectionId, schoolId } }),
      checkStudentSeatLimit(schoolId, 1),
      findSchoolContactConflict(prisma, { schoolId, email: normalizedEmail, phone: trimmedPhone }),
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { name: true, slug: true, credentialDeliveryMode: true },
      }),
      hashPassword(tempPassword),
    ]);
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }
    if (!seatCheck.allowed) {
      return NextResponse.json({ error: seatCheck.message }, { status: 402 });
    }
    if (contactConflict) {
      return NextResponse.json(
        {
          error:
            contactConflict.field === "EMAIL"
              ? `Email "${normalizedEmail}" is already registered in this school (${contactConflict.user.role}).`
              : `Phone number "${trimmedPhone}" is already registered in this school (${contactConflict.user.role}).`,
        },
        { status: 409 }
      );
    }

    const student = await prisma.$transaction(async (tx) => {
      // Auto-generate next roll number in this section
      const [lastRoll, totalStudents] = await Promise.all([
        tx.studentProfile.aggregate({
          where: { schoolId, sectionId: section.id },
          _max: { rollNumber: true },
        }),
        tx.studentProfile.count({ where: { schoolId } }),
      ]);
      const nextRoll = (lastRoll._max.rollNumber ?? 0) + 1;
      const admissionNumber = `ADM-${new Date().getFullYear()}-${String(totalStudents + 1).padStart(4, "0")}`;

      const user = await tx.user.create({
        data: {
          schoolId,
          email: normalizedEmail,
          phone: trimmedPhone,
          name: `${d.firstName} ${d.lastName}`,
          passwordHash,
          mustChangePassword: true,
          role: Role.STUDENT,
        },
      });

      const created = await tx.studentProfile.create({
        data: {
          schoolId,
          userId: user.id,
          academicYearId: section.academicYearId,
          sectionId: section.id,
          admissionNumber,
          rollNumber: nextRoll,
          firstName: d.firstName,
          lastName: d.lastName,
          dob: new Date(d.dob),
          admissionDate: d.admissionDate ? new Date(d.admissionDate) : new Date(),
          gender: d.gender,
          bloodGroup: d.bloodGroup,
          aadhaarEncrypted: encryptField(d.aadhaar),
          address: d.address,
        },
      });

      if (d.enquiryId) {
        await tx.admissionEnquiry.updateMany({
          where: { id: d.enquiryId, schoolId },
          data: { status: "ENROLLED", reviewedById: session.userId },
        });
      }

      return created;
    });

    try {
      await generateScheduleInvoices({
        schoolId,
        academicYearId: student.academicYearId,
        studentId: student.id,
        billingCycle: "MONTHLY_12",
        includeTransport: true,
        applyScholarships: true,
        includeAnnualOnJoinMonth: true,
      });
    } catch (billErr) {
      console.error("Non-blocking monthly fee schedule generation error:", billErr);
    }

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "STUDENT_ENROLLMENT",
      entityId: student.id,
      newData: { admissionNumber: student.admissionNumber, rollNumber: student.rollNumber },
    });

    const loginUrl = school
      ? buildSubdomainUrl(school.slug, "/login", getRequestHost(req.headers))
      : undefined;

    const deliveryReport = await deliverAccountCredentials({
      schoolId,
      schoolName: school?.name ?? "CampusCore",
      loginUrl,
      credentialDeliveryMode: school?.credentialDeliveryMode ?? CredentialDeliveryMode.EMAIL,
      recipientName: `${d.firstName} ${d.lastName}`,
      email: normalizedEmail,
      phone: trimmedPhone,
      roleLabel: "Student",
      tempPassword,
      studentId: student.id,
      userId: student.userId,
      trigger: "STUDENT_ENROLL",
    });

    return NextResponse.json({ student, deliveryReport }, { status: 201 });
  } catch (err) {
    console.error("Enroll error:", err);
    return NextResponse.json({ error: "Enrollment failed (check duplicate email)" }, { status: 400 });
  }
}
