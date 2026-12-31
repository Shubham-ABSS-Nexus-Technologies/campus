import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { hashPassword } from "@/lib/password";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "ADD_ALUMNI") {
      if (session.role !== Role.SCHOOL_ADMIN) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const name = String(body.name ?? "").trim();
      const email = normalizeEmail(body.email);
      const phone = body.phone ? String(body.phone).trim() : null;
      const graduationYear = Number(body.graduationYear) || new Date().getFullYear() - 1;
      const lastClassOrProgram = String(body.lastClassOrProgram ?? "Class 12").trim();

      if (!name || !email) {
        return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
      }

      const conflict = await findSchoolContactConflict(prisma, { schoolId, email, phone });
      if (conflict) {
        return NextResponse.json(
          {
            error:
              conflict.field === "EMAIL"
                ? `A user with email "${email}" already exists in this school.`
                : `Phone number "${phone}" is already registered in this school.`,
          },
          { status: 409 }
        );
      }

      const passwordHash = await hashPassword("Campus@123");
      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            schoolId,
            name,
            email,
            phone,
            passwordHash,
            role: Role.STUDENT,
            isAlumni: true,
            isActive: true,
          },
        });
        const profile = await tx.alumniProfile.create({
          data: {
            schoolId,
            userId: user.id,
            graduationYear,
            lastClassOrProgram,
            currentOrganization: body.currentOrganization ? String(body.currentOrganization).trim() : null,
            designation: body.designation ? String(body.designation).trim() : null,
            city: body.city ? String(body.city).trim() : null,
            linkedinUrl: body.linkedinUrl ? String(body.linkedinUrl).trim() : null,
          },
        });
        return { user, profile };
      });

      return NextResponse.json(
        {
          alumni: {
            id: created.profile.id,
            name: created.user.name,
            graduationYear: created.profile.graduationYear,
            lastClassOrProgram: created.profile.lastClassOrProgram,
            currentOrganization: created.profile.currentOrganization ?? "",
            designation: created.profile.designation ?? "",
            city: created.profile.city ?? "",
            linkedinUrl: created.profile.linkedinUrl ?? "",
          },
        },
        { status: 201 }
      );
    }

    const { currentOrganization, designation, city, linkedinUrl } = body;
    await prisma.alumniProfile.updateMany({
      where: { schoolId, userId: session.userId },
      data: {
        currentOrganization: currentOrganization ? String(currentOrganization).trim() : null,
        designation: designation ? String(designation).trim() : null,
        city: city ? String(city).trim() : null,
        linkedinUrl: linkedinUrl ? String(linkedinUrl).trim() : null,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to save alumni profile" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();
    const id = String(body.id ?? "");

    const existing = await prisma.alumniProfile.findFirst({ where: { id, schoolId } });
    if (!existing) return NextResponse.json({ error: "Alumni record not found" }, { status: 404 });

    const updated = await prisma.alumniProfile.update({
      where: { id: existing.id },
      data: {
        ...(body.graduationYear ? { graduationYear: Number(body.graduationYear) } : {}),
        ...(body.lastClassOrProgram ? { lastClassOrProgram: String(body.lastClassOrProgram).trim() } : {}),
        currentOrganization: body.currentOrganization ? String(body.currentOrganization).trim() : null,
        designation: body.designation ? String(body.designation).trim() : null,
        city: body.city ? String(body.city).trim() : null,
        linkedinUrl: body.linkedinUrl ? String(body.linkedinUrl).trim() : null,
      },
    });

    return NextResponse.json({ profile: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update alumni record" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing alumni id" }, { status: 400 });

    await prisma.alumniProfile.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete alumni record" }, { status: 400 });
  }
}
