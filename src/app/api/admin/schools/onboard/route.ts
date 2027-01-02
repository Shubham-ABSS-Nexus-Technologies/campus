import { NextRequest, NextResponse } from "next/server";
import { BoardType, CredentialDeliveryMode, Role } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { getPlanPreset } from "@/lib/plan-limits";
import { requireAuth } from "@/lib/auth";
import { buildSubdomainUrl, isReservedSubdomain } from "@/lib/tenant";
import { getRequestHost } from "@/lib/host";
import { sendTenantWelcomeEmail } from "@/lib/email";
import { provisionSchoolDefaults } from "@/lib/school-defaults";

const onboardSchema = z.object({
  name: z.string().min(3),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  institutionType: z.enum(["SCHOOL", "COLLEGE"]).default("SCHOOL"),
  board: z.nativeEnum(BoardType).default(BoardType.CBSE),
  email: z.string().email().optional(),
  phone: z.string().min(6).optional(),
  city: z.string().optional(),
  logoUrl: z.string().optional().or(z.literal("")),
  loginBgUrl: z.string().optional().or(z.literal("")),
  primaryColor: z.string().optional().or(z.literal("")),
  adminName: z.string().min(2),
  adminEmail: z.string().email(),
  subscriptionPlan: z.enum(["STARTER", "PRO", "ENTERPRISE"]).default("PRO"),
  credentialDeliveryMode: z
    .nativeEnum(CredentialDeliveryMode)
    .optional()
    .default(CredentialDeliveryMode.EMAIL),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();
    const parsed = onboardSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const slug = d.slug.toLowerCase().trim();
    const adminEmail = d.adminEmail.toLowerCase().trim();

    if (isReservedSubdomain(slug)) {
      return NextResponse.json(
        { error: `Subdomain "${slug}" is reserved and cannot be used.` },
        { status: 400 }
      );
    }

    const existingSlug = await prisma.school.findUnique({
      where: { slug },
      select: { id: true },
    });
    if (existingSlug) {
      return NextResponse.json({ error: `Subdomain "${slug}" is already taken.` }, { status: 409 });
    }

    const tempPassword = generateTempPassword();
    const passwordHash = await hashPassword(tempPassword);
    const preset = getPlanPreset(d.subscriptionPlan, d.institutionType);

    const portalPlaceholderSlug = slug;
    const portalUrl = buildSubdomainUrl(portalPlaceholderSlug, "/login", getRequestHost(req.headers));

    const { school, revealId } = await prisma.$transaction(async (tx) => {
      const created = await tx.school.create({
        data: {
          name: d.name.trim(),
          slug,
          institutionType: preset.institutionType,
          board: d.board,
          email: (d.email ?? adminEmail).toLowerCase().trim(),
          phone: d.phone?.trim() ?? "+91-9999999999",
          city: d.city?.trim() || null,
          logoUrl: d.logoUrl?.trim() || null,
          loginBgUrl: d.loginBgUrl?.trim() || null,
          ...(d.primaryColor?.trim() ? { primaryColor: d.primaryColor.trim() } : {}),
          subscriptionPlan: preset.subscriptionPlan,
          studentCap: preset.studentCap,
          hasHostel: preset.hasHostel,
          hasTransport: preset.hasTransport,
          hasCourseRegistration: preset.hasCourseRegistration,
          hasPlacements: preset.hasPlacements,
          hasOnlineExam: preset.hasOnlineExam,
          hasClubs: preset.hasClubs,
          hasLibrary: preset.hasLibrary,
          enabledModules: preset.enabledModules,
          credentialDeliveryMode: d.credentialDeliveryMode,
          whatsappEnabled: d.credentialDeliveryMode !== CredentialDeliveryMode.EMAIL,
        },
      });

      await tx.user.create({
        data: {
          schoolId: created.id,
          name: d.adminName.trim(),
          email: adminEmail,
          passwordHash,
          role: Role.SCHOOL_ADMIN,
          mustChangePassword: true,
        },
      });

      await tx.feeHead.createMany({
        data: [
          { schoolId: created.id, name: "Tuition Fee" },
          { schoolId: created.id, name: "Exam Fee" },
          { schoolId: created.id, name: "Transport Fee" },
        ],
      });

      await provisionSchoolDefaults(tx, created.id);

      let batchId: string | null = null;
      const encryptedPayload = encryptField(
        JSON.stringify({
          schoolName: created.name,
          portalUrl,
          adminEmail,
          adminPassword: tempPassword,
        })
      );
      if (encryptedPayload) {
        const batch = await tx.importCredentialBatch.create({
          data: {
            schoolId: created.id,
            createdByUserId: session.userId,
            importType: "SCHOOL_ONBOARDING",
            encryptedPayload,
            expiresAt: new Date(Date.now() + 15 * 60_000),
          },
          select: { id: true },
        });
        batchId = batch.id;
      }

      await recordAuditLog({
        tx,
        schoolId: created.id,
        userId: session.userId,
        action: "CREATE",
        entityType: "SCHOOL_ONBOARDED",
        entityId: created.id,
        newData: { slug: created.slug, subscriptionPlan: created.subscriptionPlan },
      });

      return { school: created, revealId: batchId };
    });

    let emailSent = false;
    try {
      const mailRes = await sendTenantWelcomeEmail({
        adminEmail,
        adminName: d.adminName.trim(),
        schoolName: school.name,
        subdomainUrl: portalUrl,
        tempPassword,
      });
      emailSent = mailRes.ok && !mailRes.skipped;
    } catch (mailErr) {
      console.error(
        "Non-blocking onboard welcome email error:",
        mailErr instanceof Error ? mailErr.message : "unknown_error"
      );
    }

    return NextResponse.json(
      {
        school,
        emailSent,
        credentials: {
          schoolName: school.name,
          portalUrl,
          email: adminEmail,
          ...(revealId ? { revealId } : {}),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to onboard institution";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 400 }
    );
  }
}
