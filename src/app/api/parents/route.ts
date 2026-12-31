import { NextRequest, NextResponse } from "next/server";
import { ParentRelationship, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    const name = String(body.name ?? "").trim();
    const email = normalizeEmail(body.email);
    const phone = String(body.phone ?? "").trim();
    const occupation = String(body.occupation ?? "").trim() || null;
    const studentId = String(body.studentId ?? "").trim();
    const relationship = (body.relationship as ParentRelationship) || ParentRelationship.GUARDIAN;

    if (!name || !email) {
      return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
    }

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

    const passwordHash = await hashPassword("Password@123");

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
            passwordHash,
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
    const { userId, isActive } = (await req.json()) as {
      userId: string;
      isActive: boolean;
    };

    await prisma.user.updateMany({
      where: { id: userId, schoolId, role: Role.PARENT },
      data: { isActive: Boolean(isActive) },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update parent status." }, { status: 400 });
  }
}
