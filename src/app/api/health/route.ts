import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const startedAt = Date.now();

export async function GET() {
  let dbConnected = false;
  let dbLatencyMs: number | null = null;

  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - dbStart;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  const status = dbConnected ? 200 : 503;

  return NextResponse.json(
    {
      status: dbConnected ? "operational" : "degraded",
      db: dbConnected,
      dbLatencyMs,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      services: {
        webApp: "operational",
        database: dbConnected ? "operational" : "degraded",
      },
      timestamp: new Date().toISOString(),
    },
    { status }
  );
}
