import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import { getCloudflareContext } from "@opennextjs/cloudflare";

if (typeof WebSocket !== "undefined") {
  neonConfig.webSocketConstructor = WebSocket;
}

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getDatabaseUrl(): string {
  if (process.env.DATABASE_URL) {
    return process.env.DATABASE_URL;
  }
  try {
    const ctx = getCloudflareContext();
    const envRecord = ctx?.env as unknown as Record<string, unknown> | undefined;
    if (envRecord?.DATABASE_URL) {
      return String(envRecord.DATABASE_URL);
    }
  } catch {
    // Not in Cloudflare Worker context
  }
  return "";
}

function createPrismaClient(): PrismaClient {
  const connectionString = getDatabaseUrl();

  if (connectionString && !connectionString.includes("localhost") && !connectionString.includes("127.0.0.1")) {
    const adapter = new PrismaNeon({ connectionString });
    return new PrismaClient({
      adapter,
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
  }

  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

function isCloudflareWorkerContext(): boolean {
  try {
    const ctx = getCloudflareContext();
    return Boolean(ctx?.env);
  } catch {
    return false;
  }
}

function getPrismaInstance(): PrismaClient {
  // In Cloudflare Workers, never reuse WebSocket/I/O pools across requests.
  // On Node.js VPS (PM2 / next start / next dev), reuse the singleton pool.
  if (process.env.NODE_ENV === "production" && isCloudflareWorkerContext()) {
    return createPrismaClient();
  }
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = createPrismaClient();
  }
  return globalForPrisma.prisma;
}

export const prisma = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getPrismaInstance();
    const value = Reflect.get(client, prop);
    return typeof value === "function" ? value.bind(client) : value;
  },
});

/**
 * Enforces strict tenant isolation by asserting a non-empty schoolId
 * and returning a scoped filter helper for Prisma queries.
 */
export function assertTenantId(schoolId: string | null | undefined): string {
  if (!schoolId) {
    throw new Error("TENANT_ISOLATION_ERROR: Missing schoolId for tenant-scoped operation.");
  }
  return schoolId;
}
