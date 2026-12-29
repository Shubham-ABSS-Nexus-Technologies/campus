import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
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
    await requireAuth([Role.SUPER_ADMIN]);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "id is required" }, { status: 400 });
    }
    await prisma.sandboxUnlock.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Unable to delete entry" }, { status: 400 });
  }
}
