import { NextRequest, NextResponse } from "next/server";
import { ParentRelationship, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { sendAccountWelcomeEmail } from "@/lib/mail";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";
import { cuidOrIdSchema, parseValidatedJson, shortTextSchema } from "@/lib/validation";

const createParentSchema = z.object({
  name: shortTextSchema,
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(20).optional().nullable(),
  occupation: z.string().trim().max(200).optional().nullable(),
  studentId: cuidOrIdSchema.optional().nullable().or(z.literal("")),
  relationship: z.nativeEnum(ParentRelationship).optional().nullable(),
});

const patchParentSchema = z.object({
  userId: cuidOrIdSchema,
  isActive: z.boolean(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = await parseValidatedJson(req, createParentSchema);
    if (!parsed.ok) return parsed.response;

    const name = parsed.data.name;
    const email = normalizeEmail(parsed.data.email);
    const phone = parsed.data.phone ?? "";
    const occupation = parsed.data.occupation || null;
    const studentId = parsed.data.studentId ?? "";
    const relationship = parsed.data.relationship ?? ParentRelationship.GUARDIAN;

    const existingUser = await prisma.user.findUnique({
      where: { schoolId_email: { schoolId, email } },
      select: { id: true, role: true },
    });
    if (existingUser && existingUser.role !== Role.PARENT) {
      return NextResponse.json(
        { error: `Email "${email}" is already registered to a ${existingUser.role} account in this school.` },
        { status: 409 }
      );
    }

    if (phone) {
      const phoneConflict = await findSchoolContactConflict(prisma, {
        schoolId,
        phone,
        excludeUserId: existingUser?.id,
      });
      if (phoneConflict) {
        return NextResponse.json(
          { error: `Phone number "${phone}" is already registered to another user in this school.` },
          { status: 409 }
        );
      }
    }

    const tempPassword = existingUser ? null : generateTempPassword();
    const passwordHash = tempPassword ? await hashPassword(tempPassword) : null;

    const result = await prisma.$transaction(async (tx) => {
      const user =
        existingUser ??
        (await tx.user.create({
          data: {
            schoolId,
            name,
            email,
            phone: phone || null,
            role: Role.PARENT,
            passwordHash: passwordHash!,
            mustChangePassword: true,
            isActive: true,
          },
        }));

      let parent = await tx.parentProfile.findFirst({
        where: { schoolId, userId: user.id },
      });

      if (!parent) {
        parent = await tx.parentProfile.create({
          data: {
            schoolId,
            userId: user.id,
            occupation,
          },
        });
      }

      if (studentId) {
        await tx.studentParent.upsert({
          where: {
            studentId_parentId: { studentId, parentId: parent.id },
          },
          update: { relationship },
          create: {
            schoolId,
            studentId,
            parentId: parent.id,
            relationship,
            isPrimary: true,
          },
        });
      }

      return parent;
    });

    if (tempPassword) {
      try {
        const school = await prisma.school.findUnique({
          where: { id: schoolId },
          select: { name: true, slug: true },
        });
        const loginUrl = school
          ? buildSubdomainUrl(school.slug, "/login", getRequestHost(req.headers))
          : undefined;
        await sendAccountWelcomeEmail({
          to: email,
          name,
          schoolName: school?.name ?? "CampusCore",
          roleLabel: "Parent",
          loginUrl,
          tempPassword,
        });
      } catch (mailErr) {
        console.error(
          "Non-blocking parent welcome email error:",
          mailErr instanceof Error ? mailErr.message : "unknown_error"
        );
      }
    }

    return NextResponse.json({ parent: result }, { status: 201 });
  } catch (err) {
    console.error("Create parent error:", err);
    return NextResponse.json({ error: "Failed to register parent." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = await parseValidatedJson(req, patchParentSchema);
    if (!parsed.ok) return parsed.response;
    const { userId, isActive } = parsed.data;

    await prisma.user.updateMany({
      where: { id: userId, schoolId, role: Role.PARENT },
      data: {
        isActive: Boolean(isActive),
        tokenVersion: { increment: 1 },
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update parent status." }, { status: 400 });
  }
}
