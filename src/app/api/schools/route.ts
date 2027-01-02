import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BoardType, CredentialDeliveryMode, InstitutionType, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, validateNewPassword, verifyPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { encryptField } from "@/lib/crypto";
import { requireAuth } from "@/lib/auth";
import { buildSubdomainUrl, isReservedSubdomain } from "@/lib/tenant";
import { getRequestHost } from "@/lib/host";
import { sendTenantWelcomeEmail } from "@/lib/mail";
import { provisionSchoolDefaults } from "@/lib/school-defaults";
import { invalidateTenantCache } from "@/lib/tenant-cache";
import { ALL_SAAS_MODULE_KEYS, getPlanPreset } from "@/lib/plan-config";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { readdir, unlink } from "fs/promises";
import path from "path";
import { logInfo } from "@/lib/logger";

const createSchoolSchema = z.object({
  name: z.string().min(3),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  board: z.nativeEnum(BoardType).default(BoardType.CBSE),
  institutionType: z.nativeEnum(InstitutionType).default(InstitutionType.SCHOOL),
  subscriptionPlan: z.string().default("GROWTH"),
  credentialDeliveryMode: z
    .nativeEnum(CredentialDeliveryMode)
    .optional()
    .default(CredentialDeliveryMode.EMAIL),
  email: z.string().email(),
  phone: z.string().min(6),
  city: z.string().optional(),
  logoUrl: z.string().optional().or(z.literal("")),
  loginBgUrl: z.string().optional().or(z.literal("")),
  primaryColor: z.string().optional().or(z.literal("")),
  adminName: z.string().min(2),
  adminEmail: z.string().email(),
  adminPassword: z.string().optional().or(z.literal("")),
});

export async function GET(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 100,
      maxLimit: 500,
    });
    const [total, schools] = await Promise.all([
      prisma.school.count(),
      prisma.school.findMany({
        orderBy: { createdAt: "desc" },
        include: {
          _count: {
            select: { students: true, users: true, staffProfiles: true },
          },
        },
        skip,
        take: limit,
      }),
    ]);
    return NextResponse.json({
      schools,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();
    const parsed = createSchoolSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const normalizedSlug = d.slug.toLowerCase().trim();
    const normalizedAdminEmail = d.adminEmail.toLowerCase().trim();

    if (isReservedSubdomain(normalizedSlug)) {
      return NextResponse.json(
        { error: `Subdomain "${normalizedSlug}" is reserved and cannot be used for a school.` },
        { status: 400 }
      );
    }

    const existingSlug = await prisma.school.findUnique({
      where: { slug: normalizedSlug },
      select: { id: true },
    });
    if (existingSlug) {
      return NextResponse.json(
        { error: `Subdomain "${normalizedSlug}" is already taken.` },
        { status: 409 }
      );
    }

    const suppliedPassword = d.adminPassword?.trim() || "";
    const passwordSupplied = suppliedPassword.length > 0;
    if (passwordSupplied) {
      const pwCheck = validateNewPassword(suppliedPassword, normalizedAdminEmail);
      if (!pwCheck.ok) {
        return NextResponse.json({ error: pwCheck.error }, { status: 400 });
      }
    }
    const plainPassword = passwordSupplied ? suppliedPassword : generateTempPassword();
    const passwordHash = await hashPassword(plainPassword);
    const preset = getPlanPreset(
      d.subscriptionPlan,
      d.institutionType === InstitutionType.COLLEGE ? "COLLEGE" : "SCHOOL"
    );

    const school = await prisma.$transaction(async (tx) => {
      const created = await tx.school.create({
        data: {
          name: d.name.trim(),
          slug: normalizedSlug,
          board: d.board,
          institutionType: d.institutionType,
          subscriptionPlan: preset.subscriptionPlan,
          studentCap: preset.studentCap,
          enabledModules: preset.enabledModules,
          credentialDeliveryMode: d.credentialDeliveryMode,
          whatsappEnabled: d.credentialDeliveryMode !== CredentialDeliveryMode.EMAIL,
          hasHostel: preset.hasHostel,
          hasTransport: preset.hasTransport,
          hasCourseRegistration: preset.hasCourseRegistration,
          hasPlacements: preset.hasPlacements,
          hasOnlineExam: preset.hasOnlineExam,
          hasClubs: preset.hasClubs,
          hasLibrary: preset.hasLibrary,
          email: d.email.trim(),
          phone: d.phone.trim(),
          city: d.city?.trim() || undefined,
          logoUrl: d.logoUrl?.trim() || null,
          loginBgUrl: d.loginBgUrl?.trim() || null,
          ...(d.primaryColor?.trim() ? { primaryColor: d.primaryColor.trim() } : {}),
        },
      });

      await tx.user.create({
        data: {
          schoolId: created.id,
          name: d.adminName.trim(),
          email: normalizedAdminEmail,
          passwordHash,
          role: Role.SCHOOL_ADMIN,
          mustChangePassword: !passwordSupplied,
        },
      });

      await provisionSchoolDefaults(tx, created.id);

      return created;
    });

    const portalUrl = buildSubdomainUrl(school.slug, "/login", getRequestHost(req.headers));

    let revealId: string | null = null;
    if (!passwordSupplied) {
      const encryptedPayload = encryptField(
        JSON.stringify({
          schoolName: school.name,
          portalUrl,
          adminEmail: normalizedAdminEmail,
          adminPassword: plainPassword,
        })
      );
      if (encryptedPayload) {
        const batch = await prisma.importCredentialBatch.create({
          data: {
            schoolId: school.id,
            createdByUserId: session.userId,
            importType: "SCHOOL_ONBOARDING",
            encryptedPayload,
            expiresAt: new Date(Date.now() + 15 * 60_000),
          },
          select: { id: true },
        });
        revealId = batch.id;
      }
    }

    let emailSent = false;
    try {
      const mailRes = await sendTenantWelcomeEmail({
        adminEmail: normalizedAdminEmail,
        adminName: d.adminName.trim(),
        schoolName: school.name,
        subdomainUrl: portalUrl,
        tempPassword: passwordSupplied ? undefined : plainPassword,
      });
      emailSent = mailRes.ok && !mailRes.skipped;
    } catch (mailErr) {
      console.error("Non-blocking school welcome email error:", mailErr);
    }

    return NextResponse.json(
      {
        school,
        emailSent,
        credentials: {
          schoolName: school.name,
          portalUrl,
          adminEmail: normalizedAdminEmail,
          ...(revealId ? { revealId } : {}),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("Create school error:", err);
    return NextResponse.json({ error: "Failed to onboard school" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const {
      id,
      isActive,
      enabledModules,
      subscriptionPlan,
      studentCap,
      subscriptionExpiresAt,
      institutionType,
      hasHostel,
      hasTransport,
      hasCourseRegistration,
      hasPlacements,
      hasOnlineExam,
      hasClubs,
      hasLibrary,
      logoUrl,
      loginBgUrl,
      primaryColor,
      credentialDeliveryMode,
    } = await req.json();

    const validDeliveryMode =
      credentialDeliveryMode === CredentialDeliveryMode.EMAIL ||
      credentialDeliveryMode === CredentialDeliveryMode.WHATSAPP ||
      credentialDeliveryMode === CredentialDeliveryMode.BOTH
        ? (credentialDeliveryMode as CredentialDeliveryMode)
        : undefined;

    const sanitizedModules = Array.isArray(enabledModules)
      ? enabledModules.filter((m): m is (typeof ALL_SAAS_MODULE_KEYS)[number] =>
          ALL_SAAS_MODULE_KEYS.includes(m)
        )
      : undefined;

    const updated = await prisma.school.update({
      where: { id },
      data: {
        ...(typeof isActive === "boolean" ? { isActive } : {}),
        ...(sanitizedModules ? { enabledModules: sanitizedModules } : {}),
        ...(typeof subscriptionPlan === "string" ? { subscriptionPlan } : {}),
        ...(typeof studentCap === "number" ? { studentCap } : {}),
        ...(subscriptionExpiresAt
          ? { subscriptionExpiresAt: new Date(subscriptionExpiresAt) }
          : {}),
        ...(institutionType === "SCHOOL" || institutionType === "COLLEGE"
          ? { institutionType }
          : {}),
        ...(sanitizedModules
          ? {
              hasHostel: sanitizedModules.includes("HOSTEL"),
              hasTransport: sanitizedModules.includes("TRANSPORT"),
              hasPlacements: sanitizedModules.includes("PLACEMENTS"),
              hasOnlineExam: sanitizedModules.includes("ONLINE_EXAMS"),
              hasLibrary: sanitizedModules.includes("LIBRARY"),
              hasClubs: sanitizedModules.includes("COMMUNICATION"),
            }
          : {}),
        ...(typeof hasHostel === "boolean" ? { hasHostel } : {}),
        ...(typeof hasTransport === "boolean" ? { hasTransport } : {}),
        ...(typeof hasCourseRegistration === "boolean" ? { hasCourseRegistration } : {}),
        ...(typeof hasPlacements === "boolean" ? { hasPlacements } : {}),
        ...(typeof hasOnlineExam === "boolean" ? { hasOnlineExam } : {}),
        ...(typeof hasClubs === "boolean" ? { hasClubs } : {}),
        ...(typeof hasLibrary === "boolean" ? { hasLibrary } : {}),
        ...(logoUrl !== undefined ? { logoUrl: logoUrl || null } : {}),
        ...(loginBgUrl !== undefined ? { loginBgUrl: loginBgUrl || null } : {}),
        ...(typeof primaryColor === "string" && primaryColor ? { primaryColor } : {}),
        ...(validDeliveryMode
          ? {
              credentialDeliveryMode: validDeliveryMode,
              ...(validDeliveryMode !== CredentialDeliveryMode.EMAIL
                ? { whatsappEnabled: true }
                : {}),
            }
          : {}),
      },
    });
    invalidateTenantCache(updated.id, updated.slug);
    return NextResponse.json({ school: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update school" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const { id, confirmSlug, adminPassword } = (await req.json()) as {
      id?: string;
      confirmSlug?: string;
      adminPassword?: string;
    };

    if (!id) {
      return NextResponse.json({ error: "School ID is required." }, { status: 400 });
    }

    if (!adminPassword || adminPassword.length < 6) {
      return NextResponse.json(
        { error: "Your Super Admin password is required to delete a school." },
        { status: 400 }
      );
    }

    const adminUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { passwordHash: true, role: true },
    });
    if (!adminUser || adminUser.role !== Role.SUPER_ADMIN) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const validPassword = await verifyPassword(adminPassword, adminUser.passwordHash);
    if (!validPassword) {
      return NextResponse.json(
        { error: "Incorrect Super Admin password. Deletion blocked." },
        { status: 403 }
      );
    }

    const school = await prisma.school.findUnique({
      where: { id },
      select: { id: true, slug: true, name: true },
    });
    if (!school) {
      return NextResponse.json({ error: "School not found." }, { status: 404 });
    }

    if (confirmSlug?.trim().toLowerCase() !== school.slug.toLowerCase()) {
      return NextResponse.json(
        { error: `Confirmation slug mismatch. Type "${school.slug}" to delete.` },
        { status: 400 }
      );
    }

    await prisma.$transaction(async (tx) => {
      await tx.auditLog.deleteMany({ where: { schoolId: id } });
      await tx.proctorLog.deleteMany({ where: { schoolId: id } });
      await tx.onlineExamAttempt.deleteMany({ where: { schoolId: id } });
      await tx.lmsProgress.deleteMany({ where: { schoolId: id } });
      await tx.userRoleAssignment.deleteMany({ where: { schoolId: id } });
      await tx.backgroundJob.deleteMany({ where: { schoolId: id } });
      await tx.idempotencyRecord.deleteMany({ where: { scope: { contains: `:${id}:` } } });
      await tx.school.delete({ where: { id } });
    });

    invalidateTenantCache(school.id, school.slug);

    // Purge uploaded local files belonging to this deleted school
    const safePrefix = school.id.replace(/[^a-zA-Z0-9_-]/g, "");
    let deletedFilesCount = 0;
    if (safePrefix) {
      const uploadDirs = Array.from(
        new Set([
          process.env.UPLOAD_DIR?.trim() || "/home/ubuntu/campuscore-uploads",
          path.join(process.cwd(), ".uploads"),
        ])
      );
      for (const dir of uploadDirs) {
        const files = await readdir(dir).catch(() => [] as string[]);
        for (const file of files) {
          if (file.startsWith(`${safePrefix}-`)) {
            await unlink(path.join(dir, file))
              .then(() => {
                deletedFilesCount++;
              })
              .catch(() => {});
          }
        }
      }
    }

    logInfo({
      event: "school_deleted_cleanup",
      schoolId: school.id,
      userId: session.userId,
      meta: { slug: school.slug, deletedFilesCount },
    });

    return NextResponse.json({
      deleted: true,
      id: school.id,
      name: school.name,
      slug: school.slug,
      deletedFilesCount,
    });
  } catch (err) {
    console.error("Delete school error:", err);
    return NextResponse.json(
      { error: "Failed to delete school and its data." },
      { status: 500 }
    );
  }
}
