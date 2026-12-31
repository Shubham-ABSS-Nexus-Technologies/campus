import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, needsPasswordRehash, verifyPassword } from "@/lib/password";
import { signSessionToken, signShortLivedToken, SESSION_COOKIE_NAME, type RoleAssignmentClaim } from "@/lib/auth";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { classifyHost, getRequestHost, getRequestProto } from "@/lib/host";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { logError, observeApi } from "@/lib/logger";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const ROLE_CODE_HOME: Record<string, string> = {
  OWNER_CHAIRMAN: "/ops/group-overview",
  CEO_DIRECTOR: "/ops/group-overview",
  CENTRAL_ADMIN: "/ops/group-overview",
  HR_MANAGER: "/ops/hr",
  HR_EXECUTIVE: "/ops/hr",
  TPO: "/ops/placements",
  RECEPTIONIST: "/ops/front-desk",
  ADMISSION_OFFICER: "/ops/front-desk",
  WARDEN: "/ops/hostel",
  LAB_ASSISTANT: "/ops/labs",
  NURSE: "/ops/infirmary",
  DRIVER: "/ops/driver",
  LIBRARIAN: "/admin/library",
};

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/auth/login", method: "POST" }, async () => {
    try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`auth:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const turnstile = await verifyTurnstileToken({
      token: body?.turnstileToken,
      expectedAction: "login",
      clientIp: ip,
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error ?? "Human verification failed." },
        { status: 403 }
      );
    }

    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const classified = classifyHost(getRequestHost(req.headers));
    const hostZone = req.headers.get("x-host-zone") ?? classified.zone;
    const tenantSlug = req.headers.get("x-tenant-slug") ?? classified.tenantSlug;

    if (hostZone === "ROOT_MARKETING") {
      return NextResponse.json(
        { error: "Please sign in from your dedicated school portal URL." },
        { status: 403 }
      );
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findFirst({
      where: buildAuthUserWhere(email, { zone: hostZone, tenantSlug }),
      include: {
        school: true,
        roleAssignments: {
          include: { roleDef: true },
          orderBy: { isPrimary: "desc" },
        },
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }
    if (!user.isActive) {
      return NextResponse.json(
        { error: "Account inactive. Please contact your administrator." },
        { status: 403 }
      );
    }

    const ua = req.headers.get("user-agent")?.slice(0, 200) ?? null;

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const minsLeft = Math.max(1, Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60_000));
      await prisma.loginActivity.create({
        data: { schoolId: user.schoolId, userId: user.id, ipAddress: ip, userAgent: ua, status: "LOCKED" },
      });
      return NextResponse.json(
        { error: `Account temporarily locked due to failed attempts. Try again in ${minsLeft} minute(s).` },
        { status: 423 }
      );
    }

    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= 5;
      await prisma.$transaction([
        prisma.user.update({
          where: { id: user.id },
          data: {
            failedLoginAttempts: shouldLock ? 0 : nextAttempts,
            lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60_000) : null,
          },
        }),
        prisma.loginActivity.create({
          data: {
            schoolId: user.schoolId,
            userId: user.id,
            ipAddress: ip,
            userAgent: ua,
            status: shouldLock ? "LOCKED" : "FAILED",
          },
        }),
      ]);
      return NextResponse.json(
        {
          error: shouldLock
            ? "Too many failed attempts. Account locked for 15 minutes."
            : "Invalid email or password.",
        },
        { status: shouldLock ? 423 : 401 }
      );
    }

    if (hostZone === "PLATFORM_ADMIN" && user.role !== "SUPER_ADMIN") {
      return NextResponse.json(
        { error: "Only Platform Super Admin accounts can sign in here." },
        { status: 403 }
      );
    }

    if (hostZone === "SCHOOL_TENANT") {
      if (tenantSlug) {
        const targetSchool = await prisma.school.findUnique({
          where: { slug: tenantSlug },
          select: { id: true, isActive: true },
        });
        if (!targetSchool) {
          return NextResponse.json(
            { error: "Tenant not found for this subdomain." },
            { status: 404 }
          );
        }
        if (!targetSchool.isActive) {
          return NextResponse.json(
            { error: "This school account is currently suspended." },
            { status: 403 }
          );
        }
      }
      if (user.role === "SUPER_ADMIN") {
        return NextResponse.json(
          { error: "Platform Super Admin accounts cannot sign in on a school portal." },
          { status: 403 }
        );
      }
      if (tenantSlug && user.school?.slug !== tenantSlug) {
        return NextResponse.json(
          { error: "This account does not belong to this school portal." },
          { status: 403 }
        );
      }
    }

    if (tenantSlug && user.role !== "SUPER_ADMIN" && user.school?.slug !== tenantSlug) {
      return NextResponse.json(
        { error: "This account does not belong to this school portal." },
        { status: 403 }
      );
    }

    if (user.school && !user.school.isActive) {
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
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
      return NextResponse.json({
        mustChangePassword: true,
        token: changeToken,
        redirectTo: "/change-password",
      });
    }

    const upgradedHash = needsPasswordRehash(user.passwordHash)
      ? await hashPassword(password)
      : undefined;

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          lastLoginAt: new Date(),
          failedLoginAttempts: 0,
          lockedUntil: null,
          ...(upgradedHash ? { passwordHash: upgradedHash } : {}),
        },
      }),
      prisma.loginActivity.create({
        data: {
          schoolId: user.schoolId,
          userId: user.id,
          ipAddress: ip,
          userAgent: ua,
          status: "SUCCESS",
        },
      }),
    ]);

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
    const redirectTo =
      (primary && ROLE_CODE_HOME[primary.roleCode]) ?? ROLE_HOME_ROUTE[user.role];

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      homeSchoolId: user.schoolId,
      schoolId: user.schoolId,
      schoolSlug: user.school?.slug ?? null,
      schoolName: user.school?.name ?? "CampusCore Platform",
      organizationId: user.school?.organizationId ?? null,
      tokenVersion: user.tokenVersion,
      activeRoleCode: primary?.roleCode ?? user.role,
      activeRoleLabel: primary?.displayName,
      activePermissions: primary?.permissions ?? [],
      assignments,
    });

    const response = NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        activeRoleCode: primary?.roleCode ?? user.role,
        schoolId: user.schoolId,
        schoolName: user.school?.name ?? null,
      },
      redirectTo,
    });

    const isHttps = getRequestProto(req.headers) === "https";

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
    } catch (err) {
      logError({ event: "login_error", error: err instanceof Error ? err.message : String(err) });
      return NextResponse.json({ error: "Internal server error" }, { status: 500 });
    }
  });
}
