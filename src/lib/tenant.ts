import { headers } from "next/headers";
import { getSession } from "./auth";
import { prisma } from "./prisma";
import { classifyHost } from "./host";

export {
  type HostZone,
  type HostClassification,
  RESERVED_SUBDOMAINS,
  getAppDomain,
  getAdminSubdomain,
  isReservedSubdomain,
  classifyHost,
  buildSubdomainUrl,
} from "./host";

/**
 * Extracts tenant subdomain from a Host header (e.g., sunrise.campuscore.website -> "sunrise").
 * Returns null on root marketing or platform admin hosts.
 */
export function extractSubdomainFromHost(host: string | null): string | null {
  const { zone, tenantSlug } = classifyHost(host);
  return zone === "SCHOOL_TENANT" ? tenantSlug : null;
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
