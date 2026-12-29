import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { getApiLatencyStats } from "@/lib/logger";

export async function GET() {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    return NextResponse.json({
      latency: getApiLatencyStats(),
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
