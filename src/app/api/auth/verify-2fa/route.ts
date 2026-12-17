import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { SESSION_COOKIE_NAME, signSessionToken } from "@/lib/auth";
import { getHomeRouteForSession } from "@/lib/rbac";
import { getRequestProto } from "@/lib/host";

export async function POST(req: NextRequest) {
  try {
    const { email, otp } = await req.json();
    const user = await prisma.user.findUnique({
      where: { email: String(email ?? "").toLowerCase().trim() },
      include: { school: true },
    });

    if (!user || !user.resetOtpHash || !user.resetOtpExpiresAt || user.resetOtpExpiresAt < new Date()) {
      return NextResponse.json({ error: "OTP invalid or expired." }, { status: 400 });
    }

    const ok = await verifyPassword(String(otp ?? "").trim(), user.resetOtpHash);
    if (!ok) {
      return NextResponse.json({ error: "Incorrect OTP." }, { status: 401 });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { resetOtpHash: null, resetOtpExpiresAt: null, lastLoginAt: new Date() },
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
    });

    const redirectTo = getHomeRouteForSession(user.role);
    const res = NextResponse.json({ ok: true, redirectTo });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: getRequestProto(req.headers) === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "2FA verification failed" }, { status: 400 });
  }
}
