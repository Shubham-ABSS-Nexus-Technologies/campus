import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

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
