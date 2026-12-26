import { NextRequest, NextResponse } from "next/server";
import { Gender, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { checkStudentSeatLimit } from "@/lib/plan-limits";
import { createFullYearInvoiceForStudent } from "@/lib/fee-billing";

const enrollSchema = z.object({
  enquiryId: z.string().optional(),
  sectionId: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  dob: z.string(),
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
    const section = await prisma.section.findFirst({
      where: { id: d.sectionId, schoolId },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    const seatCheck = await checkStudentSeatLimit(schoolId, 1);
    if (!seatCheck.allowed) {
      return NextResponse.json({ error: seatCheck.message }, { status: 402 });
    }

    const passwordHash = await hashPassword("Demo@123");

    const student = await prisma.$transaction(async (tx) => {
      // Auto-generate next roll number in this section
      const lastRoll = await tx.studentProfile.aggregate({
        where: { schoolId, sectionId: section.id },
        _max: { rollNumber: true },
      });
      const nextRoll = (lastRoll._max.rollNumber ?? 0) + 1;

      const totalStudents = await tx.studentProfile.count({ where: { schoolId } });
      const admissionNumber = `ADM-${new Date().getFullYear()}-${String(totalStudents + 1).padStart(4, "0")}`;

      const user = await tx.user.create({
        data: {
          schoolId,
          email: d.email.toLowerCase(),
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
      await createFullYearInvoiceForStudent(schoolId, student.id);
    } catch (billErr) {
      console.error("Non-blocking annual fee invoice generation error:", billErr);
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
