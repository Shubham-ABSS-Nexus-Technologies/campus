import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function getPrismaInstance(): PrismaClient {
  if (!globalForPrisma.prisma) {
    globalForPrisma.prisma = new PrismaClient({
      log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
    });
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
