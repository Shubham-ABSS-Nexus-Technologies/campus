import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { isSafeHttpOrUploadUrl } from "@/lib/security";
import { findSchoolContactConflict } from "@/lib/user-uniqueness";

const updateProfileSchema = z.object({
  phone: z.string().trim().max(20).nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  bloodGroup: z.string().trim().max(10).nullable().optional(),
  photoUrl: z.string().trim().max(500).nullable().optional(),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = updateProfileSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid profile fields." }, { status: 400 });
    }

    const d = parsed.data;
    if (!isSafeHttpOrUploadUrl(d.photoUrl)) {
      return NextResponse.json({ error: "Invalid profile photo URL." }, { status: 400 });
    }
    const cleanPhone = d.phone ? d.phone.trim() : null;
    if (cleanPhone && !/^[0-9+\-\s]{8,18}$/.test(cleanPhone)) {
      return NextResponse.json({ error: "Please enter a valid 10-digit phone number." }, { status: 400 });
    }

    if (cleanPhone) {
      const phoneConflict = await findSchoolContactConflict(prisma, {
        schoolId,
        phone: cleanPhone,
        excludeUserId: session.userId,
      });
      if (phoneConflict) {
        return NextResponse.json(
          { error: `Phone number "${cleanPhone}" is already registered to another user in this school.` },
          { status: 409 }
        );
      }
    }

    const student = await prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      select: { id: true },
    });
    if (!student) {
      return NextResponse.json({ error: "Student profile not found." }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      if (d.phone !== undefined || d.photoUrl !== undefined) {
        await tx.user.update({
          where: { id: session.userId },
          data: {
            ...(d.phone !== undefined ? { phone: cleanPhone } : {}),
            ...(d.photoUrl !== undefined ? { avatarUrl: d.photoUrl || null } : {}),
          },
        });
      }

      await tx.studentProfile.update({
        where: { id: student.id },
        data: {
          ...(d.address !== undefined ? { address: d.address || null } : {}),
          ...(d.bloodGroup !== undefined ? { bloodGroup: d.bloodGroup || null } : {}),
          ...(d.photoUrl !== undefined ? { photoUrl: d.photoUrl || null } : {}),
        },
      });
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "STUDENT_PROFILE_SELF_UPDATED",
      entityId: student.id,
      newData: {
        hasPhone: Boolean(cleanPhone),
        hasAddress: Boolean(d.address),
        bloodGroup: d.bloodGroup ?? null,
        hasPhoto: Boolean(d.photoUrl),
      },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Student profile update error:", err);
    return NextResponse.json({ error: "Failed to update profile." }, { status: 500 });
  }
}
