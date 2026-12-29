import { prisma } from "./prisma";
import type { TenantModuleFlags } from "./institution";
import { isRedisConfigured, redisDel, redisGetJson, redisSetJson } from "./redis";

export interface CachedSchool extends TenantModuleFlags {
  id: string;
  name: string;
  slug: string;
  board: string;
  city: string | null;
  logoUrl: string | null;
  loginBgUrl: string | null;
  primaryColor: string;
  isActive: boolean;
  subscriptionPlan: string;
  enabledModules: string[];
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const TTL_MS = 60_000;

export interface CachedPlatformBranding {
  platformName: string;
  logoUrl: string | null;
  loginBgUrl: string | null;
  primaryColor: string;
}

const DEFAULT_PLATFORM_BRANDING: CachedPlatformBranding = {
  platformName: "CampusCore Platform Control",
  logoUrl: null,
  loginBgUrl: null,
  primaryColor: "#dc2626",
};

const globalForCache = globalThis as unknown as {
  __campusTenantSlugCache?: Map<string, CacheEntry<CachedSchool | null>>;
  __campusTenantIdCache?: Map<string, CacheEntry<CachedSchool | null>>;
  __campusOrgBranchesCache?: Map<string, CacheEntry<Array<{ id: string; name: string }>>>;
  __campusPlatformBrandingCache?: CacheEntry<CachedPlatformBranding>;
};

const slugCache = (globalForCache.__campusTenantSlugCache ??= new Map());
const idCache = (globalForCache.__campusTenantIdCache ??= new Map());
const branchesCache = (globalForCache.__campusOrgBranchesCache ??= new Map());

const SCHOOL_SELECT = {
  id: true,
  name: true,
  slug: true,
  board: true,
  city: true,
  logoUrl: true,
  loginBgUrl: true,
  primaryColor: true,
  isActive: true,
  subscriptionPlan: true,
  enabledModules: true,
  institutionType: true,
  hasHostel: true,
  hasTransport: true,
  hasCourseRegistration: true,
  hasPlacements: true,
  hasOnlineExam: true,
  hasClubs: true,
  hasLibrary: true,
} as const;

export async function getCachedSchoolBySlug(slug: string): Promise<CachedSchool | null> {
  const now = Date.now();
  const hit = slugCache.get(slug);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  if (isRedisConfigured()) {
    const remote = await redisGetJson<CachedSchool>(`tenant:slug:${slug}`);
    if (remote) {
      slugCache.set(slug, { value: remote, expiresAt: now + TTL_MS });
      idCache.set(remote.id, { value: remote, expiresAt: now + TTL_MS });
      return remote;
    }
  }

  const school = await prisma.school.findUnique({
    where: { slug },
    select: SCHOOL_SELECT,
  });

  slugCache.set(slug, { value: school, expiresAt: now + TTL_MS });
  if (school) {
    idCache.set(school.id, { value: school, expiresAt: now + TTL_MS });
    if (isRedisConfigured()) {
      void redisSetJson(`tenant:slug:${slug}`, school, 60);
      void redisSetJson(`tenant:id:${school.id}`, school, 60);
    }
  }
  return school;
}

export async function getCachedSchoolById(id: string): Promise<CachedSchool | null> {
  const now = Date.now();
  const hit = idCache.get(id);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  if (isRedisConfigured()) {
    const remote = await redisGetJson<CachedSchool>(`tenant:id:${id}`);
    if (remote) {
      idCache.set(id, { value: remote, expiresAt: now + TTL_MS });
      slugCache.set(remote.slug, { value: remote, expiresAt: now + TTL_MS });
      return remote;
    }
  }

  const school = await prisma.school.findUnique({
    where: { id },
    select: SCHOOL_SELECT,
  });

  idCache.set(id, { value: school, expiresAt: now + TTL_MS });
  if (school) {
    slugCache.set(school.slug, { value: school, expiresAt: now + TTL_MS });
    if (isRedisConfigured()) {
      void redisSetJson(`tenant:id:${id}`, school, 60);
      void redisSetJson(`tenant:slug:${school.slug}`, school, 60);
    }
  }
  return school;
}

export async function getCachedOrgBranches(
  organizationId: string
): Promise<Array<{ id: string; name: string }>> {
  const now = Date.now();
  const hit = branchesCache.get(organizationId);
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  const branches = await prisma.school.findMany({
    where: { organizationId, isActive: true },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });

  branchesCache.set(organizationId, { value: branches, expiresAt: now + TTL_MS });
  return branches;
}

export function invalidateTenantCache(schoolId?: string | null, slug?: string | null) {
  if (schoolId) {
    idCache.delete(schoolId);
    if (isRedisConfigured()) void redisDel(`tenant:id:${schoolId}`);
  }
  if (slug) {
    slugCache.delete(slug);
    if (isRedisConfigured()) void redisDel(`tenant:slug:${slug}`);
  }
}

export async function getCachedPlatformBranding(): Promise<CachedPlatformBranding> {
  const now = Date.now();
  const hit = globalForCache.__campusPlatformBrandingCache;
  if (hit && hit.expiresAt > now) {
    return hit.value;
  }

  if (isRedisConfigured()) {
    const remote = await redisGetJson<CachedPlatformBranding>("platform:branding");
    if (remote) {
      globalForCache.__campusPlatformBrandingCache = { value: remote, expiresAt: now + TTL_MS };
      return remote;
    }
  }

  try {
    const row = await prisma.platformBranding.findUnique({
      where: { id: "default" },
      select: {
        platformName: true,
        logoUrl: true,
        loginBgUrl: true,
        primaryColor: true,
      },
    });
    const value = row ?? DEFAULT_PLATFORM_BRANDING;
    globalForCache.__campusPlatformBrandingCache = { value, expiresAt: now + TTL_MS };
    if (isRedisConfigured()) {
      void redisSetJson("platform:branding", value, 60);
    }
    return value;
  } catch {
    return DEFAULT_PLATFORM_BRANDING;
  }
}

export function invalidatePlatformBrandingCache() {
  delete globalForCache.__campusPlatformBrandingCache;
  if (isRedisConfigured()) void redisDel("platform:branding");
}
