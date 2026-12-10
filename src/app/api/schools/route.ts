import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { BoardType, Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { requireAuth } from "@/lib/auth";
import { buildSubdomainUrl, isReservedSubdomain } from "@/lib/tenant";
import { ROLE_PRESETS_25 } from "@/lib/role-presets";
import { sendTenantWelcomeEmail } from "@/lib/mail";

const createSchoolSchema = z.object({
  name: z.string().min(3),
  slug: z.string().min(2).regex(/^[a-z0-9-]+$/),
  board: z.nativeEnum(BoardType).default(BoardType.CBSE),
  email: z.string().email(),
  phone: z.string().min(6),
  city: z.string().optional(),
  adminName: z.string().min(2),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(6).optional().or(z.literal("")),
});

export async function GET() {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const schools = await prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        _count: {
          select: { students: true, users: true, staffProfiles: true },
        },
      },
    });
    return NextResponse.json({ schools });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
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

    const [existingSlug, existingEmail] = await Promise.all([
      prisma.school.findUnique({ where: { slug: normalizedSlug }, select: { id: true } }),
      prisma.user.findUnique({ where: { email: normalizedAdminEmail }, select: { id: true } }),
    ]);
    if (existingSlug) {
      return NextResponse.json(
        { error: `Subdomain "${normalizedSlug}" is already taken.` },
        { status: 409 }
      );
    }
    if (existingEmail) {
      return NextResponse.json(
        { error: `Admin email "${normalizedAdminEmail}" is already registered.` },
        { status: 409 }
      );
    }

    const plainPassword =
      d.adminPassword && d.adminPassword.trim().length >= 6
        ? d.adminPassword.trim()
        : `Campus@${Math.random().toString(36).slice(2, 6).toUpperCase()}26`;
    const passwordHash = await hashPassword(plainPassword);

    const school = await prisma.$transaction(async (tx) => {
      const created = await tx.school.create({
        data: {
          name: d.name.trim(),
          slug: normalizedSlug,
          board: d.board,
          email: d.email.trim(),
          phone: d.phone.trim(),
          city: d.city?.trim() || undefined,
        },
      });

      await tx.user.create({
        data: {
          schoolId: created.id,
          name: d.adminName.trim(),
          email: normalizedAdminEmail,
          passwordHash,
          role: Role.SCHOOL_ADMIN,
        },
      });

      // Auto-provision Nursery - Class 12 & current Academic Year
      await tx.academicYear.create({
        data: {
          schoolId: created.id,
          name: "2026-2027",
          startDate: new Date("2026-04-01"),
          endDate: new Date("2027-03-31"),
          isCurrent: true,
        },
      });

      const classNames = [
        { name: "Nursery", order: -2 },
        { name: "LKG", order: -1 },
        { name: "UKG", order: 0 },
        ...Array.from({ length: 12 }, (_, i) => ({ name: `Class ${i + 1}`, order: i + 1 })),
      ];
      await tx.classLevel.createMany({
        data: classNames.map((c) => ({
          schoolId: created.id,
          name: c.name,
          displayOrder: c.order,
        })),
      });

      await tx.roleDefinition.createMany({
        data: ROLE_PRESETS_25.map((preset) => ({
          schoolId: created.id,
          code: preset.code,
          displayName: preset.displayName,
          tier: preset.tier,
          scope: preset.scope,
          isEnabled: preset.defaultEnabled,
          isSystemPreset: true,
          permissions: preset.permissions,
        })),
      });

      return created;
    });

    const portalUrl = buildSubdomainUrl(school.slug, "/login", req.headers.get("host"));

    try {
      void sendTenantWelcomeEmail({
        adminEmail: normalizedAdminEmail,
        adminName: d.adminName.trim(),
        schoolName: school.name,
        subdomainUrl: portalUrl,
        tempPassword: plainPassword,
      });
    } catch (mailErr) {
      console.error("Non-blocking school welcome email error:", mailErr);
    }

    return NextResponse.json(
      {
        school,
        credentials: {
          schoolName: school.name,
          portalUrl,
          adminEmail: normalizedAdminEmail,
          adminPassword: plainPassword,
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
    } = await req.json();

    const updated = await prisma.school.update({
      where: { id },
      data: {
        ...(typeof isActive === "boolean" ? { isActive } : {}),
        ...(Array.isArray(enabledModules) ? { enabledModules } : {}),
        ...(typeof subscriptionPlan === "string" ? { subscriptionPlan } : {}),
        ...(typeof studentCap === "number" ? { studentCap } : {}),
        ...(subscriptionExpiresAt
          ? { subscriptionExpiresAt: new Date(subscriptionExpiresAt) }
          : {}),
      },
    });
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
      await tx.school.delete({ where: { id } });
    });

    return NextResponse.json({
      deleted: true,
      id: school.id,
      name: school.name,
      slug: school.slug,
    });
  } catch (err) {
    console.error("Delete school error:", err);
    return NextResponse.json(
      { error: "Failed to delete school and its data." },
      { status: 500 }
    );
  }
}
