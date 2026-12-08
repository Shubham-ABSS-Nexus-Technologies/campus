import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";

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
    // Fallback for Cloudflare Workers runtime bindings via OpenNext
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { getCloudflareContext } = require("@opennextjs/cloudflare");
    const ctx = getCloudflareContext();
    if (ctx?.env?.DATABASE_URL) {
      return String(ctx.env.DATABASE_URL);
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

function getPrismaInstance(): PrismaClient {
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
