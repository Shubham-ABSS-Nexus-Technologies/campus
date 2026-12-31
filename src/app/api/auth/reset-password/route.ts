import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyShortLivedToken } from "@/lib/auth";
import { hashPassword } from "@/lib/password";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

interface ResetPayload {
  userId: string;
  purpose: string;
}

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

    const { token, newPassword } = await req.json();
    if (!token || typeof newPassword !== "string" || newPassword.length < 6) {
      return NextResponse.json(
        { error: "Valid reset token and password (min 6 characters) are required." },
        { status: 400 }
      );
    }

    const payload = await verifyShortLivedToken<ResetPayload>(String(token));
    if (!payload?.userId || payload.purpose !== "password_reset") {
      return NextResponse.json(
        { error: "Reset link is invalid or has expired." },
        { status: 400 }
      );
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: payload.userId },
      select: { id: true, isActive: true },
    });
    if (!targetUser || !targetUser.isActive) {
      return NextResponse.json(
        { error: "Account is inactive or not found." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: targetUser.id },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
        tokenVersion: { increment: 1 },
      },
    });

    return NextResponse.json({ ok: true, message: "Password updated successfully." });
  } catch {
    return NextResponse.json({ error: "Failed to reset password." }, { status: 400 });
  }
}
