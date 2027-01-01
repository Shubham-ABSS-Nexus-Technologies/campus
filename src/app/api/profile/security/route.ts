import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { verifyPassword } from "@/lib/password";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { checkDistributedRateLimit } from "@/lib/rate-limit";

const securityToggleSchema = z.object({
  twoFactorEnabled: z.boolean(),
  password: z.string().min(1).max(128),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();

    const rl = await checkDistributedRateLimit(`2fa-toggle:${session.userId}`, 5, 15 * 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many security update attempts. Please wait 15 minutes." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = securityToggleSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        schoolId: true,
        isActive: true,
        passwordHash: true,
        twoFactorEnabled: true,
      },
    });
    if (!user || !user.isActive) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const validPassword = await verifyPassword(parsed.data.password, user.passwordHash);
    if (!validPassword) {
      return NextResponse.json({ error: "Password is incorrect." }, { status: 403 });
    }

    const nextEnabled = parsed.data.twoFactorEnabled;
    if (user.twoFactorEnabled === nextEnabled) {
      return NextResponse.json({ ok: true, twoFactorEnabled: nextEnabled });
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { twoFactorEnabled: nextEnabled },
      });

      await recordAuditLog({
        tx,
        schoolId: user.schoolId ?? null,
        userId: user.id,
        action: "UPDATE",
        entityType: "USER_2FA",
        entityId: user.id,
        newData: { enabled: nextEnabled },
      });
    });

    return NextResponse.json({ ok: true, twoFactorEnabled: nextEnabled });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to update security settings." }, { status: 400 });
  }
}
