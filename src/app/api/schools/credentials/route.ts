import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { decryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { checkDistributedRateLimit } from "@/lib/rate-limit";

const revealSchema = z.object({
  revealId: z.string().trim().min(1, "revealId is required."),
  password: z.string().min(1, "Super Admin password is required."),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);

    const rl = await checkDistributedRateLimit(`school-reveal:${session.userId}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many credential reveal attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const parsed = revealSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 }
      );
    }

    const superAdmin = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, isActive: true, role: true, passwordHash: true },
    });
    if (!superAdmin || !superAdmin.isActive || superAdmin.role !== Role.SUPER_ADMIN) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const validPassword = await verifyPassword(parsed.data.password, superAdmin.passwordHash);
    if (!validPassword) {
      return NextResponse.json({ error: "Invalid administrator password." }, { status: 403 });
    }

    const consumed = await prisma.$transaction(async (tx) => {
      const batch = await tx.importCredentialBatch.findFirst({
        where: {
          id: parsed.data.revealId,
          createdByUserId: session.userId,
          importType: "SCHOOL_ONBOARDING",
          expiresAt: { gt: new Date() },
        },
        select: { id: true, schoolId: true, encryptedPayload: true },
      });
      if (!batch) {
        return null;
      }

      const deleted = await tx.importCredentialBatch.deleteMany({
        where: { id: batch.id },
      });
      if (deleted.count === 0) {
        return null;
      }

      await recordAuditLog({
        tx,
        schoolId: batch.schoolId,
        userId: session.userId,
        action: "CREATE",
        entityType: "SCHOOL_ONBOARDING_CREDENTIALS_REVEALED",
        entityId: batch.id,
        newData: { actorUserId: session.userId },
      });

      return batch;
    });

    if (!consumed) {
      return NextResponse.json(
        { error: "Temporary password has expired or has already been viewed." },
        { status: 404 }
      );
    }

    const decrypted = decryptField(consumed.encryptedPayload);
    if (!decrypted) {
      return NextResponse.json({ error: "Failed to decrypt credentials." }, { status: 500 });
    }

    return NextResponse.json({ credentials: JSON.parse(decrypted) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Failed to retrieve credentials." }, { status: 400 });
  }
}
