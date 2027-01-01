/**
 * Option (a) One-time migration script for existing schools:
 * Hashes legacy plain-text `School.biometricApiKey` values into
 * `biometricApiKeyHash` (SHA-256 hex) and stores `biometricApiKeyPrefix`
 * (first 6 chars) so existing hardware devices continue working seamlessly.
 *
 * Do NOT execute automatically during code edit passes — run on staging first,
 * verify device pushes succeed, and then run on production with approval.
 * Usage: npx tsx scripts/migrate-biometric-keys.ts
 */
import { PrismaClient } from "@prisma/client";
import { hashBiometricApiKey } from "../src/lib/biometric-key";

async function main() {
  const prisma = new PrismaClient();
  try {
    const legacySchools = await prisma.school.findMany({
      where: {
        biometricApiKey: { not: null },
        biometricApiKeyHash: null,
      },
      select: { id: true, biometricApiKey: true },
    });

    let migratedCount = 0;
    for (const sch of legacySchools) {
      const rawKey = sch.biometricApiKey?.trim();
      if (!rawKey) continue;
      await prisma.school.update({
        where: { id: sch.id },
        data: {
          biometricApiKeyHash: hashBiometricApiKey(rawKey),
          biometricApiKeyPrefix: rawKey.slice(0, 6),
        },
      });
      migratedCount += 1;
    }

    console.log(
      JSON.stringify({
        event: "biometric_key_hash_migration_complete",
        scannedCount: legacySchools.length,
        migratedCount,
      })
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
