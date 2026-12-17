import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const { twoFactorEnabled } = await req.json();
    await prisma.user.update({
      where: { id: session.userId },
      data: { twoFactorEnabled: Boolean(twoFactorEnabled) },
    });
    return NextResponse.json({ ok: true, twoFactorEnabled: Boolean(twoFactorEnabled) });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
