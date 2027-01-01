import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { parseValidatedJson } from "@/lib/validation";

const createApiKeySchema = z.object({
  name: z.string().trim().min(1).max(200).optional(),
});

export async function GET() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const keys = await prisma.schoolApiKey.findMany({
      where: { schoolId },
      select: { id: true, name: true, keyPrefix: true, isActive: true, lastUsedAt: true, createdAt: true },
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ keys });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "BIOMETRIC");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = await parseValidatedJson(req, createApiKeySchema);
    if (!parsed.ok) return parsed.response;

    const rawKey = `cc_live_${crypto.randomBytes(24).toString("hex")}`;
    const keyHash = crypto.createHash("sha256").update(rawKey).digest("hex");
    const keyPrefix = rawKey.slice(0, 14);

    const created = await prisma.schoolApiKey.create({
      data: {
        schoolId,
        name: parsed.data.name || "Biometric Terminal",
        keyPrefix,
        keyHash,
      },
    });

    return NextResponse.json(
      { id: created.id, name: created.name, keyPrefix, rawKey },
      { status: 201 }
    );
  } catch {
    return NextResponse.json({ error: "Failed to create API key" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });
    await prisma.schoolApiKey.updateMany({
      where: { id, schoolId },
      data: { isActive: false },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to revoke API key" }, { status: 400 });
  }
}
