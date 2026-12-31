import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verifyShortLivedToken } from "@/lib/auth";
import { timingSafeEqualStrings } from "@/lib/otp";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

interface ResetPayload {
  userId: string;
  purpose: string;
  nonce?: string;
}

const resetPasswordSchema = z.object({
  token: z.string().min(1, "Reset link is invalid or has expired."),
  newPassword: z.string(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`reset-pw:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many password reset attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = resetPasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const { token, newPassword } = parsed.data;
    const payload = await verifyShortLivedToken<ResetPayload>(token);
    if (
      !payload?.userId ||
      payload.purpose !== "password_reset" ||
      typeof payload.nonce !== "string" ||
      !payload.nonce
    ) {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: {
        id: true,
        email: true,
        isActive: true,
        passwordResetNonce: true,
      },
    });

    if (
      !targetUser ||
      !targetUser.isActive ||
      !targetUser.passwordResetNonce ||
      !timingSafeEqualStrings(payload.nonce, targetUser.passwordResetNonce)
    ) {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const pwCheck = validateNewPassword(newPassword, targetUser.email);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: 400 });
    }

    const passwordHash = await hashPassword(newPassword);
    // Atomically consume the single-use nonce so concurrent replays fail cleanly.
    const consumed = await prisma.user.updateMany({
      where: {
        id: targetUser.id,
        isActive: true,
        passwordResetNonce: payload.nonce,
      },
      data: {
        passwordHash,
        mustChangePassword: false,
        passwordResetNonce: null,
        resetOtpHash: null,
        resetOtpExpiresAt: null,
        resetOtpAttempts: 0,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
    });

    if (consumed.count === 0) {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, message: "Password updated successfully." });
  } catch {
    return NextResponse.json({ error: "Failed to reset password." }, { status: 400 });
  }
}
