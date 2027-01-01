import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { OTP_MAX_ATTEMPTS, verifyPurposeScopedOtp } from "@/lib/otp";
import { SESSION_COOKIE_NAME, signSessionToken, type RoleAssignmentClaim } from "@/lib/auth";
import { getHomeRouteForSession } from "@/lib/rbac";
import { classifyHost, getRequestHost, getRequestProto } from "@/lib/host";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";

const verify2faSchema = z.object({
  email: z.string().trim().email("Valid email is required."),
  otp: z.string().trim().min(1, "OTP is required."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const ipRl = await checkDistributedRateLimit(`verify-2fa:ip:${ip}`, 10, 60_000);
    if (!ipRl.allowed) {
      return NextResponse.json(
        { error: "Too many 2FA attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = verify2faSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Email and OTP are required." }, { status: 400 });
    }

    const normalizedEmail = parsed.data.email.toLowerCase();
    const cleanOtp = parsed.data.otp;

    const acctRl = await checkDistributedRateLimit(`verify-2fa:acct:${normalizedEmail}`, 5, 300_000);
    if (!acctRl.allowed) {
      return NextResponse.json(
        { error: "Too many invalid OTP attempts. Please wait 5 minutes." },
        { status: 429 }
      );
    }

    const classified = classifyHost(getRequestHost(req.headers));
    const hostZone = req.headers.get("x-host-zone") ?? classified.zone;
    const tenantSlug = req.headers.get("x-tenant-slug") ?? classified.tenantSlug;

    const user = await prisma.user.findFirst({
      where: buildAuthUserWhere(normalizedEmail, { zone: hostZone, tenantSlug }),
      include: {
        school: true,
        roleAssignments: {
          where: { roleDef: { isEnabled: true } },
          include: { roleDef: true },
          orderBy: { isPrimary: "desc" },
        },
      },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 400 });
    }

    if (user.school && !user.school.isActive) {
      return NextResponse.json(
        { error: "This school account is currently suspended." },
        { status: 403 }
      );
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      return NextResponse.json(
        { error: "Account temporarily locked. Please try again later." },
        { status: 429 }
      );
    }

    const otpCheck = await verifyPurposeScopedOtp({
      candidateOtp: cleanOtp,
      record: {
        otpHash: user.loginOtpHash,
        expiresAt: user.loginOtpExpiresAt,
        attempts: user.loginOtpAttempts,
      },
    });

    if (!otpCheck.ok) {
      if (otpCheck.shouldIncrement) {
        const updated = await prisma.user.update({
          where: { id: user.id },
          data: {
            loginOtpAttempts: { increment: 1 },
            failedLoginAttempts: { increment: 1 },
          },
          select: { loginOtpAttempts: true },
        });
        if (updated.loginOtpAttempts >= OTP_MAX_ATTEMPTS) {
          await prisma.user.update({
            where: { id: user.id },
            data: {
              loginOtpHash: null,
              loginOtpExpiresAt: null,
              loginOtpAttempts: 0,
            },
          });
        }
      } else if (otpCheck.shouldInvalidate) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            loginOtpHash: null,
            loginOtpExpiresAt: null,
            loginOtpAttempts: 0,
          },
        });
      }
      return NextResponse.json({ error: otpCheck.error }, { status: 400 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        loginOtpHash: null,
        loginOtpExpiresAt: null,
        loginOtpAttempts: 0,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const assignments: RoleAssignmentClaim[] = user.roleAssignments.map((a) => ({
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

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      homeSchoolId: user.schoolId,
      schoolId: user.schoolId,
      schoolSlug: user.school?.slug ?? null,
      schoolName: user.school?.name ?? "CampusCore",
      organizationId: user.school?.organizationId ?? null,
      tokenVersion: user.tokenVersion,
      activeRoleCode: primary?.roleCode ?? user.role,
      activeRoleLabel: primary?.displayName,
      activePermissions: primary?.permissions ?? [],
      assignments,
    });

    const host = getRequestHost(req.headers);
    const redirectTo = getHomeRouteForSession(user.role);
    const res = NextResponse.json({ ok: true, redirectTo });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" || getRequestProto(req.headers, host) === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "2FA verification failed" }, { status: 400 });
  }
}
