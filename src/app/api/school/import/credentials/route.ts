import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { decryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { checkDistributedRateLimit } from "@/lib/rate-limit";

const revealSchema = z.object({
  importId: z.string().trim().min(1, "Import reference ID is required."),
  password: z.string().min(1, "Administrator password is required."),
});

export interface StoredImportCredential {
  fullName: string;
  email: string;
  role: string;
  identifier: string;
  temporaryPassword: string;
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);

    const perm = assertBranchPermission(session, schoolId, "admissions.manage", {
      allowHomeRoles: [Role.SCHOOL_ADMIN],
    });
    if (!perm.ok) {
      return NextResponse.json({ error: perm.error }, { status: perm.status });
    }

    const rl = await checkDistributedRateLimit(
      `import-creds:${schoolId}:${session.userId}`,
      10,
      60_000
    );
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many credential reveal attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = revealSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request." },
        { status: 400 }
      );
    }

    const adminUser = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, isActive: true, passwordHash: true },
    });

    if (!adminUser || !adminUser.isActive) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const validPassword = await verifyPassword(parsed.data.password, adminUser.passwordHash);
    if (!validPassword) {
      return NextResponse.json({ error: "Invalid administrator password." }, { status: 403 });
    }

    const consumedBatch = await prisma.$transaction(async (tx) => {
      const batch = await tx.importCredentialBatch.findFirst({
        where: {
          id: parsed.data.importId,
          schoolId,
          createdByUserId: session.userId,
          expiresAt: { gt: new Date() },
        },
        select: { id: true, encryptedPayload: true, importType: true },
      });
      if (!batch) {
        return null;
      }

      const deleted = await tx.importCredentialBatch.deleteMany({
        where: { id: batch.id, schoolId },
      });
      if (deleted.count === 0) {
        return null;
      }
      return batch;
    });

    if (!consumedBatch) {
      return NextResponse.json(
        { error: "Temporary credentials have expired or have already been viewed." },
        { status: 404 }
      );
    }

    const decrypted = decryptField(consumedBatch.encryptedPayload);
    if (!decrypted) {
      return NextResponse.json(
        { error: "Failed to decrypt credentials." },
        { status: 500 }
      );
    }

    const credentials = JSON.parse(decrypted) as StoredImportCredential[];

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "IMPORT_CREDENTIALS_REVEALED",
      entityId: consumedBatch.id,
      newData: {
        importType: consumedBatch.importType,
        count: credentials.length,
        actorUserId: session.userId,
      },
    });

    return NextResponse.json({ credentials });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to load credentials";
    return NextResponse.json(
      { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Failed to load credentials" },
      { status: msg === "UNAUTHORIZED" ? 401 : 400 }
    );
  }
}
