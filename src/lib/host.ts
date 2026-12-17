export type HostZone = "ROOT_MARKETING" | "PLATFORM_ADMIN" | "SCHOOL_TENANT";

export const RESERVED_SUBDOMAINS = [
  "www",
  "admin",
  "hq",
  "app",
  "api",
  "mail",
  "smtp",
  "cdn",
  "static",
  "assets",
  "status",
  "docs",
  "help",
  "support",
  "billing",
  "superadmin",
  "demo",
  "hub",
  "jobs",
  "auth",
  "staging",
  "uat",
  "vpn",
] as const;

export const SAAS_SUBDOMAIN_REWRITES: Record<string, string> = {
  demo: "/demo-portal",
  status: "/status",
  support: "/support",
  hub: "/campus-hub",
  jobs: "/jobs",
};

export function getAppDomain(): string {
  const configured = process.env.NEXT_PUBLIC_APP_DOMAIN ?? process.env.NEXT_PUBLIC_ROOT_DOMAIN;
  if (configured && configured.trim().length > 0) {
    return configured
      .trim()
      .replace(/^https?:\/\//i, "")
      .replace(/\/.*$/, "")
      .split(":")[0]
      .toLowerCase()
      .trim();
  }
  return process.env.NODE_ENV === "production" ? "campuscore.website" : "localhost";
}

export function getRequestHost(hdrs: { get(name: string): string | null }): string | null {
  const forwarded = hdrs.get("x-forwarded-host");
  if (forwarded && forwarded.trim().length > 0) {
    return forwarded.split(",")[0].trim();
  }
  const host = hdrs.get("host");
  return host && host.trim().length > 0 ? host.trim() : null;
}

export function getRequestProto(
  hdrs: { get(name: string): string | null },
  resolvedHost?: string | null
): "http" | "https" {
  const forwardedProto = hdrs.get("x-forwarded-proto");
  if (forwardedProto && forwardedProto.trim().length > 0) {
    const first = forwardedProto.split(",")[0].trim().toLowerCase();
    if (first === "https" || first === "http") {
      return first;
    }
  }
  const cfVisitor = hdrs.get("cf-visitor");
  if (cfVisitor && cfVisitor.includes('"https"')) {
    return "https";
  }
  const hostname = (resolvedHost ?? getRequestHost(hdrs) ?? "").split(":")[0].toLowerCase().trim();
  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".localhost")) {
    return "http";
  }
  return process.env.NODE_ENV === "production" ? "https" : "http";
}

export function getRequestOrigin(hdrs: { get(name: string): string | null }): string {
  const host = getRequestHost(hdrs);
  const proto = getRequestProto(hdrs, host);
  return `${proto}://${host ?? "localhost:3000"}`;
}

export function getAdminSubdomain(): string {
  return (process.env.NEXT_PUBLIC_ADMIN_SUBDOMAIN ?? "admin").toLowerCase().trim();
}

export function isReservedSubdomain(slug: string): boolean {
  const normalized = slug.toLowerCase().trim();
  if ((RESERVED_SUBDOMAINS as readonly string[]).includes(normalized)) {
    return true;
  }
  return normalized === getAdminSubdomain();
}

export interface HostClassification {
  zone: HostZone;
  tenantSlug: string | null;
  saasSubdomain?: string | null;
  customDomain?: string | null;
  hostname: string;
}

/**
 * Classifies an incoming request host into one of 3 isolated zones:
 * - ROOT_MARKETING: campuscore.website, www.campuscore.website, localhost:3000
 * - PLATFORM_ADMIN: admin.campuscore.website, admin.localhost:3000, or localhost?mode=admin
 * - SCHOOL_TENANT: <slug>.campuscore.website, <slug>.localhost:3000
 */
export function classifyHost(
  host: string | null,
  modeParam?: string | null
): HostClassification {
  const hostname = (host ?? "").split(":")[0].toLowerCase().trim();
  const appDomain = getAppDomain();
  const adminSubdomain = getAdminSubdomain();

  if (
    modeParam === "admin" &&
    (hostname === "localhost" || hostname === "127.0.0.1" || hostname.endsWith(".workers.dev"))
  ) {
    return { zone: "PLATFORM_ADMIN", tenantSlug: null, hostname };
  }

  if (hostname === "localhost" || hostname === "127.0.0.1" || hostname === "") {
    if (hostname && !hostname.endsWith(".workers.dev")) {
    return { zone: "SCHOOL_TENANT", tenantSlug: null, customDomain: hostname, hostname };
  }

  return { zone: "ROOT_MARKETING", tenantSlug: null, hostname };
  }

  if (hostname.endsWith(".localhost")) {
    const sub = hostname.slice(0, -".localhost".length);
    if (sub === adminSubdomain) {
      return { zone: "PLATFORM_ADMIN", tenantSlug: null, hostname };
    }
    if (sub === "www" || sub === "") {
      return { zone: "ROOT_MARKETING", tenantSlug: null, saasSubdomain: null, hostname };
    }
    if (SAAS_SUBDOMAIN_REWRITES[sub]) {
      return { zone: "ROOT_MARKETING", tenantSlug: null, saasSubdomain: sub, hostname };
    }
    return { zone: "SCHOOL_TENANT", tenantSlug: sub, saasSubdomain: null, hostname };
  }

  if (hostname === appDomain || hostname === `www.${appDomain}`) {
    return { zone: "ROOT_MARKETING", tenantSlug: null, saasSubdomain: null, hostname };
  }

  if (hostname.endsWith(`.${appDomain}`)) {
    const sub = hostname.slice(0, -`.${appDomain}`.length);
    if (sub === adminSubdomain) {
      return { zone: "PLATFORM_ADMIN", tenantSlug: null, saasSubdomain: null, hostname };
    }
    if (sub === "www" || sub === "") {
      return { zone: "ROOT_MARKETING", tenantSlug: null, saasSubdomain: null, hostname };
    }
    if (SAAS_SUBDOMAIN_REWRITES[sub]) {
      return { zone: "ROOT_MARKETING", tenantSlug: null, saasSubdomain: sub, hostname };
    }
    return { zone: "SCHOOL_TENANT", tenantSlug: sub, saasSubdomain: null, hostname };
  }

  if (hostname && !hostname.endsWith(".workers.dev")) {
    return { zone: "SCHOOL_TENANT", tenantSlug: null, customDomain: hostname, hostname };
  }

  return { zone: "ROOT_MARKETING", tenantSlug: null, hostname };
}

/**
 * Builds the full URL for a given subdomain on the current environment.
 */
export function buildSubdomainUrl(
  subdomain: string,
  path = "/login",
  currentHost?: string | null
): string {
  const cleanSub = subdomain.toLowerCase().trim();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  if (currentHost) {
    const [rawHost, port] = currentHost.split(":");
    const hostLower = rawHost.toLowerCase();
    if (hostLower === "localhost" || hostLower.endsWith(".localhost") || hostLower === "127.0.0.1") {
      const portSuffix = port ? `:${port}` : "";
      return `http://${cleanSub}.localhost${portSuffix}${cleanPath}`;
    }
  }
  const domain = getAppDomain();
  const baseDomain = domain === "localhost" ? "campuscore.website" : domain;
  return `https://${cleanSub}.${baseDomain}${cleanPath}`;
}

export function getGoogleCallbackUrl(host: string | null): string {
  const rawHost = (host ?? "localhost:3000").toLowerCase();
  const [hostname, port] = rawHost.split(":");
  if (hostname === "localhost" || hostname.endsWith(".localhost") || hostname === "127.0.0.1") {
    return `http://localhost${port ? `:${port}` : ":3000"}/api/auth/google/callback`;
  }
  const appDomain = getAppDomain();
  const baseDomain = appDomain === "localhost" ? "campuscore.website" : appDomain;
  return `https://${baseDomain}/api/auth/google/callback`;
}
