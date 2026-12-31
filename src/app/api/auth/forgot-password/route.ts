import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword } from "@/lib/password";
import { signShortLivedToken } from "@/lib/auth";
import { classifyHost, getRequestHost, getRequestOrigin } from "@/lib/host";
import { sendEmail, sendPasswordResetLinkEmail } from "@/lib/email";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
    }

    const body = await req.json();
    const step = (body.step as "request" | "reset" | "link" | undefined) ?? "link";
    const email = String(body.email ?? "").toLowerCase().trim();

    if (!email) {
      return NextResponse.json({ error: "Email is required." }, { status: 400 });
    }

    const classified = classifyHost(getRequestHost(req.headers));
    const hostZone = req.headers.get("x-host-zone") ?? classified.zone;
    const tenantSlug = req.headers.get("x-tenant-slug") ?? classified.tenantSlug;

    const userSelect = {
      id: true,
      name: true,
      email: true,
      isActive: true,
      resetOtpHash: true,
      resetOtpExpiresAt: true,
    } as const;

    let user = null;
    if (hostZone === "PLATFORM_ADMIN" || tenantSlug) {
      user = await prisma.user.findFirst({
        where: buildAuthUserWhere(email, { zone: hostZone, tenantSlug }),
        select: userSelect,
      });
    } else {
      const matches = await prisma.user.findMany({
        where: { email, isActive: true },
        select: userSelect,
        take: 2,
      });
      if (matches.length === 1) {
        user = matches[0];
      }
    }

    if (step === "link") {
      if (user && user.isActive) {
        const token = await signShortLivedToken(
          { userId: user.id, purpose: "password_reset" },
          "1h"
        );
        const origin = getRequestOrigin(req.headers);
        const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
        await sendPasswordResetLinkEmail({
          to: user.email,
          name: user.name,
          resetUrl,
        });
      }
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a password reset link has been sent.",
      });
    }

    if (step === "request") {
      if (user && user.isActive) {
        const otp = String(Math.floor(100000 + Math.random() * 900000));
        const otpHash = await hashPassword(otp);
        await Promise.all([
          prisma.user.update({
            where: { id: user.id },
            data: {
              resetOtpHash: otpHash,
              resetOtpExpiresAt: new Date(Date.now() + 15 * 60_000),
            },
          }),
          sendEmail({
            to: user.email,
            subject: "CampusCore Password Reset OTP",
            html: `<p>Hello <strong>${user.name}</strong>,</p><p>Your one-time password (OTP) to reset your CampusCore password is:</p><h2 style="letter-spacing:4px;color:#dc2626;">${otp}</h2><p>This OTP is valid for 15 minutes.</p>`,
          }),
        ]);
      }

      // Always return generic success to prevent email enumeration
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a 6-digit OTP has been sent.",
      });
    }

    if (step === "reset") {
      const otp = String(body.otp ?? "").trim();
      const newPassword = String(body.newPassword ?? "");

      if (!otp || newPassword.length < 6) {
        return NextResponse.json(
          { error: "Valid 6-digit OTP and password (min 6 chars) are required." },
          { status: 400 }
        );
      }

      if (
        !user ||
        !user.isActive ||
        !user.resetOtpHash ||
        !user.resetOtpExpiresAt ||
        user.resetOtpExpiresAt < new Date()
      ) {
        return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 400 });
      }

      const validOtp = await verifyPassword(otp, user.resetOtpHash);
      if (!validOtp) {
        return NextResponse.json({ error: "Invalid OTP." }, { status: 400 });
      }

      const nextHash = await hashPassword(newPassword);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: nextHash,
          resetOtpHash: null,
          resetOtpExpiresAt: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
        },
      });

      return NextResponse.json({
        ok: true,
        message: "Password reset successful. You can now sign in.",
      });
    }

    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to process reset request." }, { status: 500 });
  }
}
