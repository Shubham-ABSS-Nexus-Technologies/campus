/**
 * Read-only audit script (do NOT mutate records automatically):
 * Lists accounts created before `mustChangePassword` enforcement whose
 * `mustChangePassword` flag is still `false` and that came from bulk import
 * or school onboarding (never signed in yet, or created with a SCHOOL_ADMIN /
 * imported student / imported staff profile).
 *
 * Usage: npx tsx scripts/list-legacy-temp-accounts.ts
 */
import { PrismaClient, Role } from "@prisma/client";

async function main() {
  const prisma = new PrismaClient();
  try {
    const candidates = await prisma.user.findMany({
      where: {
        mustChangePassword: false,
        isActive: true,
        OR: [
          { lastLoginAt: null },
          { role: Role.SCHOOL_ADMIN },
          { studentProfile: { isNot: null } },
          { staffProfile: { isNot: null } },
        ],
      },
      select: {
        id: true,
        role: true,
        schoolId: true,
        lastLoginAt: true,
        createdAt: true,
        school: { select: { slug: true, name: true } },
      },
      orderBy: [{ schoolId: "asc" }, { createdAt: "desc" }],
    });

    console.log(
      JSON.stringify(
        {
          totalCandidates: candidates.length,
          neverLoggedInCount: candidates.filter((u) => u.lastLoginAt === null).length,
          accounts: candidates.map((u) => ({
            id: u.id,
            schoolSlug: u.school?.slug ?? null,
            role: u.role,
            lastLoginAt: u.lastLoginAt?.toISOString() ?? null,
            createdAt: u.createdAt.toISOString(),
          })),
        },
        null,
        2
      )
    );
  } finally {
    await prisma.$disconnect();
  }
}

void main();
