import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { getApiLatencyStats } from "@/lib/logger";
import { isRedisConfigured } from "@/lib/redis";
import { isCloudStorageConfigured } from "@/lib/storage";
import { getCircuitBreakerSnapshot } from "@/lib/circuit-breaker";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const [pendingJobs, failedJobs] = await Promise.all([
      prisma.backgroundJob.count({ where: { status: "PENDING" } }),
      prisma.backgroundJob.count({ where: { status: "FAILED" } }),
    ]);

    return NextResponse.json({
      latency: getApiLatencyStats(),
      scale: {
        statelessJwtAuth: true,
        redisConfigured: isRedisConfigured(),
        cloudStorageConfigured: isCloudStorageConfigured(),
        circuitBreakers: getCircuitBreakerSnapshot(),
        queue: { pendingJobs, failedJobs },
      },
      timestamp: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
}
