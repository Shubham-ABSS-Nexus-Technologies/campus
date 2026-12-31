import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { getHomeRouteForSession } from "@/lib/rbac";
import { classifyHost, getRequestHost, getRequestProto } from "@/lib/host";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";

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

    const { email, otp } = await req.json();
    const normalizedEmail = String(email ?? "").toLowerCase().trim();
    const cleanOtp = String(otp ?? "").trim();

    if (!normalizedEmail || !cleanOtp) {
      return NextResponse.json({ error: "Email and OTP are required." }, { status: 400 });
    }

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
      include: { school: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.json({ error: "OTP invalid or expired." }, { status: 400 });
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

    if (!user.resetOtpHash || !user.resetOtpExpiresAt || user.resetOtpExpiresAt < new Date()) {
      return NextResponse.json({ error: "OTP invalid or expired." }, { status: 400 });
    }

    const ok = await verifyPassword(cleanOtp, user.resetOtpHash);
    if (!ok) {
      const nextAttempts = user.failedLoginAttempts + 1;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          ...(nextAttempts >= 5 ? { lockedUntil: new Date(Date.now() + 15 * 60_000) } : {}),
        },
      });
      return NextResponse.json({ error: "Incorrect OTP." }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetOtpHash: null,
        resetOtpExpiresAt: null,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const token = await signSessionToken({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      schoolId: user.schoolId,
      schoolSlug: user.school?.slug ?? null,
      schoolName: user.school?.name ?? "CampusCore",
      organizationId: user.school?.organizationId ?? null,
      tokenVersion: user.tokenVersion,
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
