import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

export async function GET(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 100,
      maxLimit: 500,
    });
    const [total, unlocks] = await Promise.all([
      prisma.sandboxUnlock.count(),
      prisma.sandboxUnlock.findMany({
        orderBy: { unlockedAt: "desc" },
        skip,
        take: limit,
      }),
    ]);
    return NextResponse.json({
      unlocks,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const id = req.nextUrl.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }

    const existing = await prisma.sandboxUnlock.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Sandbox unlock entry not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.sandboxUnlock.delete({ where: { id: existing.id } });
      await recordAuditLog({
        tx,
        schoolId: null,
        userId: session.userId,
        action: "DELETE",
        entityType: "SANDBOX_UNLOCK",
        entityId: existing.id,
        newData: { actorUserId: session.userId },
      });
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg === "UNAUTHORIZED" || msg === "FORBIDDEN") {
      return NextResponse.json(
        { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Forbidden" },
        { status: msg === "UNAUTHORIZED" ? 401 : 403 }
      );
    }
    return NextResponse.json({ error: "Unable to delete entry" }, { status: 400 });
  }
}
