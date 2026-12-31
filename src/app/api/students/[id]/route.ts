import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Gender, Role, StudentStatus } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { recordAuditLog } from "@/lib/audit";

const patchStudentSchema = z.object({
  firstName: z.string().trim().min(1).max(60).optional(),
  lastName: z.string().trim().min(1).max(60).optional(),
  sectionId: z.string().min(1).optional(),
  rollNumber: z.coerce.number().int().min(1).max(9999).optional(),
  gender: z.nativeEnum(Gender).optional(),
  status: z.nativeEnum(StudentStatus).optional(),
  resetPassword: z.boolean().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { id } = await context.params;

    const existing = await prisma.studentProfile.findFirst({
      where: { id, schoolId },
      include: {
        user: { select: { id: true, email: true } },
        section: { include: { classLevel: true } },
      },
    });
    if (!existing) {
      return NextResponse.json({ error: "Student not found." }, { status: 404 });
    }

    const parsed = patchStudentSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid student update data." }, { status: 400 });
    }

    const d = parsed.data;
    let nextAcademicYearId = existing.academicYearId;
    if (d.sectionId && d.sectionId !== existing.sectionId) {
      const targetSection = await prisma.section.findFirst({
        where: { id: d.sectionId, schoolId },
      });
      if (!targetSection) {
        return NextResponse.json({ error: "Selected section not found." }, { status: 404 });
      }
      nextAcademicYearId = targetSection.academicYearId;
    }

    let generatedPassword: string | null = null;
    if (d.resetPassword) {
      generatedPassword = `Campus@${crypto.randomBytes(2).toString("hex").toUpperCase()}26`;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const nextFirst = d.firstName ?? existing.firstName;
      const nextLast = d.lastName ?? existing.lastName;

      const student = await tx.studentProfile.update({
        where: { id: existing.id },
        data: {
          firstName: nextFirst,
          lastName: nextLast,
          ...(d.sectionId ? { sectionId: d.sectionId, academicYearId: nextAcademicYearId } : {}),
          ...(d.rollNumber !== undefined ? { rollNumber: d.rollNumber } : {}),
          ...(d.gender ? { gender: d.gender } : {}),
          ...(d.status ? { status: d.status } : {}),
        },
        include: {
          section: { include: { classLevel: true } },
          user: { select: { email: true } },
        },
      });

      const userUpdate: {
        name?: string;
        isActive?: boolean;
        passwordHash?: string;
        tokenVersion?: { increment: number };
      } = {};
      if (d.firstName || d.lastName) {
        userUpdate.name = `${nextFirst} ${nextLast}`;
      }
      if (d.status) {
        userUpdate.isActive = d.status === StudentStatus.ACTIVE;
        if (d.status !== StudentStatus.ACTIVE) {
          userUpdate.tokenVersion = { increment: 1 };
        }
      }
      if (generatedPassword) {
        userUpdate.passwordHash = await hashPassword(generatedPassword);
        userUpdate.tokenVersion = { increment: 1 };
      }

      if (Object.keys(userUpdate).length > 0) {
        await tx.user.update({
          where: { id: existing.userId },
          data: userUpdate,
        });
      }

      return student;
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "STUDENT_PROFILE_ADMIN_EDIT",
      entityId: updated.id,
      previousData: {
        name: `${existing.firstName} ${existing.lastName}`,
        sectionId: existing.sectionId,
        rollNumber: existing.rollNumber,
        status: existing.status,
      },
      newData: {
        name: `${updated.firstName} ${updated.lastName}`,
        sectionId: updated.sectionId,
        rollNumber: updated.rollNumber,
        status: updated.status,
        passwordReset: Boolean(generatedPassword),
      },
    });

    return NextResponse.json({
      student: {
        id: updated.id,
        firstName: updated.firstName,
        lastName: updated.lastName,
        sectionId: updated.sectionId,
        className: `${updated.section.classLevel.name} - ${updated.section.name}`,
        rollNumber: updated.rollNumber,
        gender: updated.gender,
        status: updated.status,
        email: updated.user.email,
      },
      temporaryPassword: generatedPassword,
      message: generatedPassword
        ? `Student updated & password reset for ${updated.firstName} ${updated.lastName}.`
        : `Updated profile for ${updated.firstName} ${updated.lastName}.`,
    });
  } catch (err) {
    console.error("Student PATCH error:", err);
    return NextResponse.json({ error: "Failed to update student." }, { status: 400 });
  }
}
