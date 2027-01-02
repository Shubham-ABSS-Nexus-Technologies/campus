import { NextRequest, NextResponse } from "next/server";
import { CredentialDeliveryMode, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";
import { deliverAccountCredentials } from "@/lib/credential-delivery";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";
import {
  cuidOrIdSchema,
  formatValidationError,
  parseValidatedJson,
  safeUploadUrlSchema,
  shortTextSchema,
} from "@/lib/validation";

const optionalShortNullable = z.string().trim().max(200).optional().nullable();
const optionalSafeUrlNullable = safeUploadUrlSchema.optional().nullable().or(z.literal(""));

const addAlumniSchema = z.object({
  action: z.literal("ADD_ALUMNI"),
  name: shortTextSchema,
  email: z.string().trim().email().max(254),
  phone: z.string().trim().max(20).optional().nullable(),
  graduationYear: z.coerce.number().int().min(1950).max(2100).optional(),
  lastClassOrProgram: z.string().trim().max(200).optional(),
  currentOrganization: optionalShortNullable,
  designation: optionalShortNullable,
  city: optionalShortNullable,
  linkedinUrl: optionalSafeUrlNullable,
});

const selfUpdateAlumniSchema = z.object({
  currentOrganization: optionalShortNullable,
  designation: optionalShortNullable,
  city: optionalShortNullable,
  linkedinUrl: optionalSafeUrlNullable,
});

const patchAlumniSchema = z.object({
  id: cuidOrIdSchema,
  graduationYear: z.coerce.number().int().min(1950).max(2100).optional(),
  lastClassOrProgram: z.string().trim().min(1).max(200).optional(),
  currentOrganization: optionalShortNullable,
  designation: optionalShortNullable,
  city: optionalShortNullable,
  linkedinUrl: optionalSafeUrlNullable,
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    if (body.action === "ADD_ALUMNI") {
      if (session.role !== Role.SCHOOL_ADMIN) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const parsed = addAlumniSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatValidationError(parsed.error) },
          { status: 400 }
        );
      }
      const data = parsed.data;
      const name = data.name;
      const email = normalizeEmail(data.email);
      const phone = data.phone || null;
      const graduationYear = data.graduationYear ?? new Date().getFullYear() - 1;
      const lastClassOrProgram = data.lastClassOrProgram || "Class 12";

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

      const tempPassword = generateTempPassword();
      const [passwordHash, school] = await Promise.all([
        hashPassword(tempPassword),
        prisma.school.findUnique({
          where: { id: schoolId },
          select: { name: true, slug: true, credentialDeliveryMode: true },
        }),
      ]);
      const created = await prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            schoolId,
            name,
            email,
            phone,
            passwordHash,
            mustChangePassword: true,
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
            currentOrganization: data.currentOrganization || null,
            designation: data.designation || null,
            city: data.city || null,
            linkedinUrl: data.linkedinUrl || null,
          },
        });
        return { user, profile };
      });

      const loginUrl = school
        ? buildSubdomainUrl(school.slug, "/login", getRequestHost(req.headers))
        : undefined;
      await deliverAccountCredentials({
        schoolId,
        schoolName: school?.name ?? "CampusCore",
        loginUrl,
        credentialDeliveryMode: school?.credentialDeliveryMode ?? CredentialDeliveryMode.EMAIL,
        recipientName: name,
        email,
        phone,
        roleLabel: "Alumni",
        tempPassword,
        userId: created.user.id,
        trigger: "ALUMNI_ADD",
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

    const parsedSelf = selfUpdateAlumniSchema.safeParse(body);
    if (!parsedSelf.success) {
      return NextResponse.json(
        { error: formatValidationError(parsedSelf.error) },
        { status: 400 }
      );
    }
    const { currentOrganization, designation, city, linkedinUrl } = parsedSelf.data;
    await prisma.alumniProfile.updateMany({
      where: { schoolId, userId: session.userId },
      data: {
        currentOrganization: currentOrganization || null,
        designation: designation || null,
        city: city || null,
        linkedinUrl: linkedinUrl || null,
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
    const parsed = await parseValidatedJson(req, patchAlumniSchema);
    if (!parsed.ok) return parsed.response;
    const body = parsed.data;
    const id = body.id;

    const existing = await prisma.alumniProfile.findFirst({ where: { id, schoolId } });
    if (!existing) return NextResponse.json({ error: "Alumni record not found" }, { status: 404 });

    const updated = await prisma.alumniProfile.update({
      where: { id: existing.id },
      data: {
        ...(body.graduationYear !== undefined ? { graduationYear: body.graduationYear } : {}),
        ...(body.lastClassOrProgram ? { lastClassOrProgram: body.lastClassOrProgram } : {}),
        currentOrganization: body.currentOrganization || null,
        designation: body.designation || null,
        city: body.city || null,
        linkedinUrl: body.linkedinUrl || null,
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
