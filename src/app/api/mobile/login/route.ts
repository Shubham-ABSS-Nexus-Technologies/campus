import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { signSessionToken, signShortLivedToken, type RoleAssignmentClaim } from "@/lib/auth";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";

const mobileLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const ROLE_CODE_HOME: Record<string, string> = {
  OWNER_CHAIRMAN: "/ops/group-overview",
  CEO_DIRECTOR: "/ops/group-overview",
  CENTRAL_ADMIN: "/ops/group-overview",
  RECEPTIONIST: "/ops/front-desk",
  ADMISSION_OFFICER: "/ops/front-desk",
  WARDEN: "/ops/hostel",
  LAB_ASSISTANT: "/ops/labs",
  NURSE: "/ops/infirmary",
  DRIVER: "/ops/driver",
  LIBRARIAN: "/admin/library",
};

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`mobile-auth:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const hostZone = req.headers.get("x-host-zone");
    const tenantSlug = req.headers.get("x-tenant-slug");

    if (hostZone === "ROOT_MARKETING" || hostZone === "PLATFORM_ADMIN") {
      return NextResponse.json(
        { error: "Please sign in using your school's portal subdomain." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const parsed = mobileLoginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: buildAuthUserWhere(parsed.data.email, { zone: hostZone, tenantSlug }),
      include: {
        school: true,
        roleAssignments: {
          include: { roleDef: true },
          orderBy: { isPrimary: "desc" },
        },
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    if (user.role === "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Platform Super Admin accounts cannot sign in on the mobile school app." },
        { status: 403 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid credentials." }, { status: 401 });
    }

    if (tenantSlug && user.school?.slug !== tenantSlug) {
      return NextResponse.json(
        { error: "This account does not belong to this school portal." },
        { status: 403 }
      );
    }

    if (!user.school || !user.school.isActive) {
      return NextResponse.json(
        { error: "This school account is currently suspended." },
        { status: 403 }
      );
    }

    if (user.mustChangePassword) {
      const changeToken = await signShortLivedToken(
        { userId: user.id, purpose: "password_change_required" },
        "15m"
      );
      return NextResponse.json({
        mustChangePassword: true,
        token: changeToken,
        redirectTo: "/change-password",
      });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const assignments: RoleAssignmentClaim[] = user.roleAssignments
      .filter((a) => a.roleDef.isEnabled)
      .map((a) => ({
        roleCode: a.roleDef.code,
        displayName: a.roleDef.displayName,
        scope: a.roleDef.scope,
        schoolId: a.schoolId,
        branchId: a.branchId ?? user.schoolId,
        branchName: user.school?.name ?? null,
        permissions: a.roleDef.permissions.filter(
          (p) => !(a.roleDef.code === "CENTRAL_ADMIN" && p === "roles.configure")
        ),
      }));

    const primary = assignments[0];
    const activeRole = primary?.roleCode ?? user.role;
    const permissions = primary?.permissions ?? [];
    const homeRoute =
      (primary && ROLE_CODE_HOME[primary.roleCode]) ?? ROLE_HOME_ROUTE[user.role];

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      homeSchoolId: user.schoolId,
      schoolId: user.schoolId,
      schoolSlug: user.school.slug,
      schoolName: user.school.name,
      organizationId: user.school.organizationId ?? null,
      tokenVersion: user.tokenVersion,
      activeRoleCode: activeRole,
      activeRoleLabel: primary?.displayName,
      activePermissions: permissions,
      assignments,
    });

    return NextResponse.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
      },
      activeRole,
      roles: assignments.map((a) => ({
        code: a.roleCode,
        displayName: a.displayName,
        branchId: a.branchId,
      })),
      permissions,
      school: {
        id: user.school.id,
        slug: user.school.slug,
        name: user.school.name,
        logoUrl: user.school.logoUrl,
        board: user.school.board,
        city: user.school.city,
        primaryColor: "#dc2626",
      },
      homeRoute,
    });
  } catch (err) {
    console.error("Mobile login error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
