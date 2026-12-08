import { headers } from "next/headers";
import { getSession } from "./auth";
import { prisma } from "./prisma";

/**
 * Extracts tenant subdomain from a Host header (e.g., sunrise.campuscore.app -> "sunrise").
 * Returns null on bare root domains (localhost:3000, campuscore.app).
 */
export function extractSubdomainFromHost(host: string | null): string | null {
  if (!host) return null;
  const hostname = host.split(":")[0].toLowerCase();
  const rootDomain = (process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000")
    .split(":")[0]
    .toLowerCase();

  if (hostname === rootDomain || hostname === "localhost" || hostname === "127.0.0.1") {
    return null;
  }
  if (hostname.endsWith(`.${rootDomain}`)) {
    return hostname.replace(`.${rootDomain}`, "");
  }
  return null;
}

/**
 * Resolves the active tenant (schoolId + slug) on the server using:
 * 1. Authenticated session (`session.schoolId`)
 * 2. Subdomain header (`x-tenant-slug` set by middleware)
 * 3. Optional query/slug fallback for localhost:3000 testing
 */
export async function resolveTenantContext(fallbackSlug?: string | null) {
  const session = await getSession();
  if (session?.schoolId) {
    return {
      schoolId: session.schoolId,
      schoolSlug: session.schoolSlug,
      schoolName: session.schoolName,
    };
  }

  const hdrs = await headers();
  const slug = hdrs.get("x-tenant-slug") ?? fallbackSlug ?? null;
  if (!slug) return null;

  const school = await prisma.school.findUnique({
    where: { slug },
    select: { id: true, slug: true, name: true, isActive: true },
  });

  if (!school || !school.isActive) return null;
  return {
    schoolId: school.id,
    schoolSlug: school.slug,
    schoolName: school.name,
  };
}
