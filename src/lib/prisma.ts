import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL ?? "";

  // Use Neon serverless driver adapter on Cloudflare Workers / Neon cloud DB
  if (connectionString.includes("neon.tech")) {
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

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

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
