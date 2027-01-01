import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { hashPassword, validateNewPassword } from "@/lib/password";
import {
  OTP_MAX_ATTEMPTS,
  OTP_TTL_MS,
  generateOtp,
  generateResetNonce,
  hashOtp,
  verifyPurposeScopedOtp,
} from "@/lib/otp";
import { signShortLivedToken } from "@/lib/auth";
import { classifyHost, getRequestHost, getRequestOrigin } from "@/lib/host";
import { sendEmail, sendPasswordResetLinkEmail } from "@/lib/email";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";
import { escapeHtml } from "@/lib/security";
import { logError } from "@/lib/logger";

const forgotBodySchema = z.object({
  step: z.enum(["request", "reset", "link"]).default("link"),
  email: z.string().trim().email("Valid email is required."),
  otp: z.string().optional(),
  newPassword: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`forgot:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = forgotBodySchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Valid email is required." },
        { status: 400 }
      );
    }

    const step = parsed.data.step;
    const email = parsed.data.email.toLowerCase();

    const acctBucket = step === "reset" ? `forgot:reset:${email}` : `forgot:req:${email}`;
    const acctRl = await checkDistributedRateLimit(acctBucket, 5, 300_000);
    if (!acctRl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please wait a few minutes before trying again." },
        { status: 429 }
      );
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
      resetOtpAttempts: true,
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
      const nonce = generateResetNonce();
      if (user && user.isActive) {
        await prisma.user.update({
          where: { id: user.id },
          data: { passwordResetNonce: nonce },
        });
        const token = await signShortLivedToken(
          { userId: user.id, purpose: "password_reset", nonce },
          "1h"
        );
        const origin = getRequestOrigin(req.headers);
        const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(token)}`;
        void sendPasswordResetLinkEmail({
          to: user.email,
          name: user.name,
          resetUrl,
        }).catch((err) => {
          logError({
            event: "forgot_link_mail_error",
            error: err instanceof Error ? err.message : String(err),
          });
        });
      } else {
        // Balance CPU time across existing and non-existing accounts
        await signShortLivedToken(
          { userId: "dummy", purpose: "password_reset", nonce },
          "1h"
        );
      }
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a password reset link has been sent.",
      });
    }

    if (step === "request") {
      const otp = generateOtp();
      // Always hash an OTP with Argon2id so non-existent emails perform the same work
      const otpHash = await hashOtp(otp);

      if (user && user.isActive) {
        await prisma.user.update({
          where: { id: user.id },
          data: {
            resetOtpHash: otpHash,
            resetOtpExpiresAt: new Date(Date.now() + OTP_TTL_MS),
            resetOtpAttempts: 0,
          },
        });
        void sendEmail({
          to: user.email,
          subject: "CampusCore Password Reset OTP",
          html: `<p>Hello <strong>${escapeHtml(user.name)}</strong>,</p><p>Your one-time password (OTP) to reset your CampusCore password is:</p><h2 style="letter-spacing:4px;color:#dc2626;">${otp}</h2><p>This OTP is valid for 15 minutes.</p>`,
        }).catch((err) => {
          logError({
            event: "forgot_otp_mail_error",
            error: err instanceof Error ? err.message : String(err),
          });
        });
      }

      // Always return generic success to prevent email enumeration
      return NextResponse.json({
        ok: true,
        message: "If an account exists for that email, a 6-digit OTP has been sent.",
      });
    }

    if (step === "reset") {
      const otp = String(parsed.data.otp ?? "").trim();
      const newPassword = String(parsed.data.newPassword ?? "");

      if (!/^\d{6}$/.test(otp)) {
        return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 400 });
      }

      const pwCheck = validateNewPassword(newPassword, email);
      if (!pwCheck.ok) {
        return NextResponse.json({ error: pwCheck.error }, { status: 400 });
      }

      if (!user || !user.isActive) {
        return NextResponse.json({ error: "Invalid or expired OTP." }, { status: 400 });
      }

      const otpCheck = await verifyPurposeScopedOtp({
        candidateOtp: otp,
        record: {
          otpHash: user.resetOtpHash,
          expiresAt: user.resetOtpExpiresAt,
          attempts: user.resetOtpAttempts,
        },
      });

      if (!otpCheck.ok) {
        if (otpCheck.shouldIncrement) {
          const updated = await prisma.user.update({
            where: { id: user.id },
            data: { resetOtpAttempts: { increment: 1 } },
            select: { resetOtpAttempts: true },
          });
          if (updated.resetOtpAttempts >= OTP_MAX_ATTEMPTS) {
            await prisma.user.update({
              where: { id: user.id },
              data: { resetOtpHash: null, resetOtpExpiresAt: null, resetOtpAttempts: 0 },
            });
          }
        } else if (otpCheck.shouldInvalidate) {
          await prisma.user.update({
            where: { id: user.id },
            data: { resetOtpHash: null, resetOtpExpiresAt: null, resetOtpAttempts: 0 },
          });
        }
        return NextResponse.json({ error: otpCheck.error }, { status: 400 });
      }

      const nextHash = await hashPassword(newPassword);
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: nextHash,
          mustChangePassword: false,
          resetOtpHash: null,
          resetOtpExpiresAt: null,
          resetOtpAttempts: 0,
          passwordResetNonce: null,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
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
