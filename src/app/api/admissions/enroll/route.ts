import { NextRequest, NextResponse } from "next/server";
import { Gender, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { checkStudentSeatLimit } from "@/lib/plan-limits";
import { generateScheduleInvoices } from "@/lib/fee-billing";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";

const enrollSchema = z.object({
  enquiryId: z.string().optional(),
  sectionId: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  phone: z.string().optional(),
  dob: z.string(),
  admissionDate: z.string().optional(),
  gender: z.nativeEnum(Gender),
  bloodGroup: z.string().optional(),
  aadhaar: z.string().optional(),
  address: z.string().optional(),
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

    const [section, seatCheck, contactConflict, passwordHash] = await Promise.all([
      prisma.section.findFirst({ where: { id: d.sectionId, schoolId } }),
      checkStudentSeatLimit(schoolId, 1),
      findSchoolContactConflict(prisma, { schoolId, email: normalizedEmail, phone: trimmedPhone }),
      hashPassword("Demo@123"),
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

    return NextResponse.json({ student }, { status: 201 });
  } catch (err) {
    console.error("Enroll error:", err);
    return NextResponse.json({ error: "Enrollment failed (check duplicate email)" }, { status: 400 });
  }
}
