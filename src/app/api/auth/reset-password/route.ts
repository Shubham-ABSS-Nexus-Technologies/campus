import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyShortLivedToken } from "@/lib/auth";
import { hashPassword } from "@/lib/password";

interface ResetPayload {
  userId: string;
  purpose: string;
}

export async function POST(req: NextRequest) {
  try {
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

    const passwordHash = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: payload.userId },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });

    return NextResponse.json({ ok: true, message: "Password updated successfully." });
  } catch {
    return NextResponse.json({ error: "Failed to reset password." }, { status: 400 });
  }
}
