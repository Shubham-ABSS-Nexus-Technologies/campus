import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getApiLatencyStats } from "@/lib/logger";
import { withTimeout } from "@/lib/timeout";
import { isRedisConfigured } from "@/lib/redis";
import { isCloudStorageConfigured } from "@/lib/storage";
import { getCircuitBreakerSnapshot } from "@/lib/circuit-breaker";

const startedAt = Date.now();

export async function GET() {
  let dbConnected = false;
  let dbLatencyMs: number | null = null;

  try {
    const dbStart = Date.now();
    await withTimeout(prisma.$queryRaw`SELECT 1`, 3_000, "db_health_ping");
    dbLatencyMs = Date.now() - dbStart;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  const latency = getApiLatencyStats();
  const status = dbConnected ? 200 : 503;

  return NextResponse.json(
    {
      status: dbConnected ? "operational" : "degraded",
      db: dbConnected,
      dbLatencyMs,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      apiLatency: {
        sampleCount: latency.sampleCount,
        p50Ms: latency.p50Ms,
        p95Ms: latency.p95Ms,
        p99Ms: latency.p99Ms,
        errorRatePct: latency.errorRatePct,
      },
      scaleReadiness: {
        statelessJwtAuth: true,
        redisDistributedCache: isRedisConfigured(),
        cloudObjectStorage: isCloudStorageConfigured(),
        circuitBreakers: getCircuitBreakerSnapshot(),
      },
      services: {
        webApp: "operational",
        database: dbConnected ? "operational" : "degraded",
      },
      timestamp: new Date().toISOString(),
    },
    { status }
  );
}
