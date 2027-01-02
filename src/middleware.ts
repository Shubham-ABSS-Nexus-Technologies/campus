import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "./lib/jwt";
import { getHomeRouteForSession, ROLE_ALLOWED_PREFIXES } from "./lib/rbac";
import {
  buildSubdomainUrl,
  classifyHost,
  getAdminSubdomain,
  getRequestHost,
  getRequestOrigin,
  SAAS_SUBDOMAIN_REWRITES,
  type HostZone,
} from "./lib/host";

const SCHOOL_DASHBOARD_PREFIXES = [
  "/admin",
  "/teacher",
  "/student",
  "/parent",
  "/accountant",
  "/gatekeeper",
  "/ops",
  "/leaves",
  "/staff",
  "/notices",
  "/messages",
  "/ptm",
  "/certificates",
  "/calendar",
  "/placements",
  "/alumni",
  "/profile",
];

function matchesPrefix(pathname: string, prefixes: string[]): boolean {
  return prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

export async function middleware(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.startsWith("/icons/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const host = getRequestHost(request.headers);
  const origin = getRequestOrigin(request.headers);
  const redirectTo = (path: string) => NextResponse.redirect(new URL(path, origin));
  const modeParam = searchParams.get("mode");
  const classification = classifyHost(host, modeParam);

  const authHeader = request.headers.get("authorization");
  const bearerToken =
    authHeader && /^bearer\s+/i.test(authHeader)
      ? authHeader.replace(/^bearer\s+/i, "").trim()
      : null;
  const token = bearerToken || request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // On localhost, if already authenticated as SUPER_ADMIN and hitting super-admin routes,
  // treat as PLATFORM_ADMIN so ?mode=admin login transitions cleanly into /super-admin.
  let zone: HostZone = classification.zone;
  const isLocalOrPreview =
    classification.hostname === "localhost" ||
    classification.hostname === "127.0.0.1";
  if (
    zone === "ROOT_MARKETING" &&
    isLocalOrPreview &&
    session?.role === "SUPER_ADMIN" &&
    (pathname.startsWith("/super-admin") ||
      pathname.startsWith("/api/schools") ||
      pathname.startsWith("/api/leads") ||
      pathname.startsWith("/api/super-admin") ||
      pathname.startsWith("/api/jobs") ||
      pathname.startsWith("/api/auth"))
  ) {
    zone = "PLATFORM_ADMIN";
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-host-zone", zone);
  if (classification.tenantSlug) {
    requestHeaders.set("x-tenant-slug", classification.tenantSlug);
  }
  if (classification.customDomain) {
    requestHeaders.set("x-custom-domain", classification.customDomain);
  }

  // =========================================================================
  // ZONE 1: ROOT MARKETING DOMAIN (campuscore.website / www / localhost:3000)
  // =========================================================================
  if (zone === "ROOT_MARKETING") {
    const SAAS_PATH_TO_SUBDOMAIN: Record<string, string> = {
      "/status": "status",
      "/support": "support",
      "/campus-hub": "hub",
      "/jobs": "jobs",
    };

    const SAAS_ALLOWED_APIS: Record<string, string[]> = {
      status: ["/api/health"],
      support: ["/api/support", "/api/health"],
      hub: ["/api/health"],
      jobs: ["/api/jobs", "/api/support", "/api/health"],
    };

    // Strict isolation for dedicated SaaS subdomains (demo, status, support, hub, jobs)
    if (classification.saasSubdomain) {
      const sub = classification.saasSubdomain;
      if (sub === "demo") {
        const rootHost = host?.replace(/^demo\./i, "") ?? "campuscore.website";
        return NextResponse.redirect(
          new URL("/book-demo", `${origin.startsWith("https") ? "https" : "http"}://${rootHost}`)
        );
      }
      const saasTarget = SAAS_SUBDOMAIN_REWRITES[sub];

      if (saasTarget && pathname === "/") {
        return NextResponse.rewrite(new URL(saasTarget, request.url), {
          request: { headers: requestHeaders },
        });
      }

      const allowedApis = SAAS_ALLOWED_APIS[sub] ?? ["/api/health"];
      if (allowedApis.includes(pathname)) {
        return NextResponse.next({ request: { headers: requestHeaders } });
      }

      if (pathname.startsWith("/api/")) {
        return NextResponse.json(
          { error: `Endpoint not available on ${sub} subdomain.` },
          { status: 403 }
        );
      }

      // If user visits another SaaS page path (e.g. /status on demo.*), redirect to its dedicated subdomain
      const targetSub = SAAS_PATH_TO_SUBDOMAIN[pathname];
      if (targetSub && targetSub !== sub) {
        return NextResponse.redirect(buildSubdomainUrl(targetSub, "/", host));
      }

      // Marketing-only paths redirect back to root domain
      if (
        pathname === "/book-demo" ||
        pathname === "/login" ||
        pathname === "/privacy-policy" ||
        pathname === "/delete-account"
      ) {
        const rootHost = host?.replace(new RegExp(`^${sub}\\.`, "i"), "") ?? "campuscore.website";
        return NextResponse.redirect(new URL(pathname, `${origin.startsWith("https") ? "https" : "http"}://${rootHost}`));
      }

      return redirectTo("/");
    }

    // On production root domain (campuscore.website / www), redirect SaaS paths to their dedicated subdomains
    if (!isLocalOrPreview && SAAS_PATH_TO_SUBDOMAIN[pathname]) {
      return NextResponse.redirect(
        buildSubdomainUrl(SAAS_PATH_TO_SUBDOMAIN[pathname], "/", host)
      );
    }

    // /super-admin* on root domain -> redirect to admin subdomain login
    if (pathname === "/super-admin" || pathname.startsWith("/super-admin/")) {
      const adminUrl = buildSubdomainUrl(getAdminSubdomain(), "/login", host);
      return NextResponse.redirect(adminUrl);
    }

    // School dashboard routes on root domain -> redirect to Find Your School Portal (/login)
    if (matchesPrefix(pathname, SCHOOL_DASHBOARD_PREFIXES)) {
      return redirectTo("/login");
    }

    // Public static images
    if (pathname.startsWith("/images/")) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // Public marketing routes & public endpoints
    if (
      pathname === "/" ||
      pathname === "/features" ||
      pathname === "/schools" ||
      pathname === "/colleges" ||
      pathname === "/roles" ||
      pathname === "/pricing" ||
      pathname === "/about" ||
      pathname === "/book-demo" ||
      pathname === "/login" ||
      pathname === "/forgot-password" ||
      pathname === "/reset-password" ||
      pathname === "/change-password" ||
      pathname === "/demo-portal" ||
      pathname === "/status" ||
      pathname === "/support" ||
      pathname === "/campus-hub" ||
      pathname === "/jobs" ||
      pathname === "/privacy-policy" ||
      pathname === "/privacy" ||
      pathname === "/terms" ||
      pathname === "/refund-policy" ||
      pathname === "/delete-account" ||
      pathname === "/manifest.webmanifest" ||
      pathname === "/api/health" ||
      pathname === "/api/support" ||
      pathname === "/api/public/demo-lead" ||
      pathname === "/api/public/branding" ||
      pathname === "/api/jobs" ||
      pathname === "/api/auth/login" ||
      pathname === "/api/auth/logout" ||
      pathname === "/api/auth/verify-2fa" ||
      pathname === "/api/auth/forgot-password" ||
      pathname === "/api/auth/reset-password" ||
      pathname === "/api/auth/change-password" ||
      pathname === "/api/auth/google/callback" ||
      pathname.startsWith("/api/uploads/") ||
      (pathname === "/api/mobile/bootstrap" && request.method === "GET") ||
      pathname.startsWith("/api/webhooks/") ||
      pathname.startsWith("/api/cron/")
    ) {
      const res = NextResponse.next({ request: { headers: requestHeaders } });
      if (pathname === "/" && !classification.saasSubdomain) {
        res.headers.set("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
        res.headers.set("Vary", "Accept-Encoding");
      }
      return res;
    }

    // /api/leads on root domain: POST only
    if (pathname === "/api/leads" || pathname.startsWith("/api/leads/")) {
      if (request.method === "POST") {
        return NextResponse.next({ request: { headers: requestHeaders } });
      }
      return NextResponse.json(
        { error: "Forbidden on marketing domain" },
        { status: 403 }
      );
    }

    // Block all other APIs and unknown tenant routes on root marketing domain
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "This API is only accessible from a school or admin portal." },
        { status: 403 }
      );
    }

    return redirectTo("/");
  }

  // =========================================================================
  // ZONE 2: PLATFORM SUPER ADMIN SUBDOMAIN (admin.campuscore.website)
  // =========================================================================
  if (zone === "PLATFORM_ADMIN") {
    const isAdminAllowedApi =
      pathname.startsWith("/api/auth/") ||
      pathname.startsWith("/api/schools") ||
      pathname.startsWith("/api/leads") ||
      pathname.startsWith("/api/super-admin") ||
      pathname.startsWith("/api/jobs") ||
      pathname === "/api/upload/branding" ||
      pathname.startsWith("/api/uploads/") ||
      pathname === "/api/health";

    // Block all school-level dashboards on Platform Admin subdomain
    if (matchesPrefix(pathname, SCHOOL_DASHBOARD_PREFIXES)) {
      return redirectTo(session?.role === "SUPER_ADMIN" ? "/super-admin" : "/login");
    }

    // Root "/" on admin subdomain -> always open /login first
    if (pathname === "/") {
      const target = modeParam === "admin" ? "/login?mode=admin" : "/login";
      return redirectTo(target);
    }

    // Public endpoints on admin subdomain
    if (
      pathname.startsWith("/api/auth/") ||
      pathname.startsWith("/api/uploads/") ||
      pathname === "/api/health"
    ) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // /login, /forgot-password, /reset-password, /change-password on admin subdomain
    if (
      pathname === "/login" ||
      pathname === "/forgot-password" ||
      pathname === "/reset-password" ||
      pathname === "/change-password"
    ) {
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    // Block non-allowed APIs
    if (pathname.startsWith("/api/") && !isAdminAllowedApi) {
      return NextResponse.json(
        { error: "Not available on Platform Admin portal." },
        { status: 403 }
      );
    }

    // Require SUPER_ADMIN session for /super-admin* and admin APIs
    if (!session) {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
      }
      return redirectTo(modeParam === "admin" ? "/login?mode=admin" : "/login");
    }

    if (session.role !== "SUPER_ADMIN") {
      if (pathname.startsWith("/api/")) {
        return NextResponse.json({ error: "Forbidden: Super Admin only" }, { status: 403 });
      }
      return redirectTo("/login?error=super_admin_only");
    }

    if (pathname === "/super-admin" || pathname.startsWith("/super-admin/") || isAdminAllowedApi) {
      requestHeaders.set("x-user-id", session.userId);
      requestHeaders.set("x-user-role", session.role);
      return NextResponse.next({ request: { headers: requestHeaders } });
    }

    return redirectTo("/super-admin");
  }

  // =========================================================================
  // ZONE 3: SCHOOL TENANT SUBDOMAIN (<school-slug>.campuscore.website)
  // =========================================================================
  const tenantSlug = classification.tenantSlug;

  // Block /super-admin* completely on school subdomains
  if (pathname === "/super-admin" || pathname.startsWith("/super-admin/")) {
    return NextResponse.rewrite(new URL("/not-found", request.url));
  }

  // Root "/" on school subdomain -> role dashboard if logged in, else /login
  if (pathname === "/") {
    if (session && session.role !== "SUPER_ADMIN" && session.schoolSlug === tenantSlug) {
      return redirectTo(getHomeRouteForSession(session.role, session.activeRoleCode));
    }
    return redirectTo("/login");
  }

  const isTenantPublic =
    pathname === "/login" ||
    pathname === "/forgot-password" ||
    pathname === "/reset-password" ||
    pathname === "/change-password" ||
    pathname === "/admissions" ||
    pathname === "/admission-enquiry" ||
    pathname === "/manifest.webmanifest" ||
    pathname.startsWith("/verify/") ||
    pathname === "/api/public/admissions" ||
    pathname === "/api/public/branding" ||
    pathname === "/api/auth/login" ||
    pathname === "/api/auth/logout" ||
    pathname === "/api/auth/verify-2fa" ||
    pathname === "/api/auth/forgot-password" ||
    pathname === "/api/auth/reset-password" ||
    pathname === "/api/auth/change-password" ||
    pathname === "/api/auth/google" ||
    pathname === "/api/auth/google/exchange" ||
    pathname === "/api/mobile/bootstrap" ||
    pathname === "/api/mobile/login" ||
    pathname === "/api/mobile/webview-session" ||
    pathname === "/api/admissions/enquiry" ||
    pathname.startsWith("/api/webhooks/") ||
    pathname.startsWith("/api/uploads/") ||
    pathname === "/api/integrations/biometric" ||
    pathname === "/api/v1/integrations/biometric-attendance" ||
    pathname === "/api/health";

  // Redirect authenticated school users away from /login unless explicitly opening portal login (?portal=1)
  if (
    pathname === "/login" &&
    session &&
    session.role !== "SUPER_ADMIN" &&
    session.schoolSlug === tenantSlug &&
    searchParams.get("portal") !== "1"
  ) {
    return redirectTo(getHomeRouteForSession(session.role, session.activeRoleCode));
  }

  if (isTenantPublic) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return redirectTo("/login");
  }

  // Block SUPER_ADMIN from accessing school subdomains
  if (session.role === "SUPER_ADMIN") {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Super Admin cannot access school tenant portals." },
        { status: 403 }
      );
    }
    return redirectTo("/login?error=super_admin_blocked");
  }

  // Strict tenant isolation
  if (tenantSlug && session.schoolSlug !== tenantSlug) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Tenant mismatch" }, { status: 403 });
    }
    return redirectTo("/login?error=tenant_mismatch");
  }

  // Role-based dashboard prefix check
  if (matchesPrefix(pathname, SCHOOL_DASHBOARD_PREFIXES) && !pathname.startsWith("/ops")) {
    const allowed = ROLE_ALLOWED_PREFIXES[session.role] ?? [];
    const activePerms = session.activePermissions ?? [];
    const roleCode = session.activeRoleCode;
    const hasOpsSubpageAccess =
      pathname.startsWith("/leaves") ||
      pathname.startsWith("/notices") ||
      pathname.startsWith("/messages") ||
      pathname.startsWith("/ptm") ||
      pathname.startsWith("/calendar") ||
      pathname.startsWith("/placements") ||
      pathname.startsWith("/alumni") ||
      pathname.startsWith("/profile/security") ||
      pathname.startsWith("/certificates") ||
      pathname.startsWith("/staff/payslips") ||
      (pathname.startsWith("/admin/inventory") && session.role === "ACCOUNTANT") ||
      (pathname.startsWith("/student/report-card") && (session.role === "PARENT" || session.role === "SCHOOL_ADMIN")) ||
      (pathname.startsWith("/admin/library") && (activePerms.includes("library.manage") || roleCode === "LIBRARIAN")) ||
      (pathname.startsWith("/admin/transport") && (activePerms.includes("transport.manage") || roleCode === "TRANSPORT_MANAGER")) ||
      (pathname.startsWith("/accountant") && activePerms.includes("fees.collect")) ||
      (pathname.startsWith("/admin/admissions") && (activePerms.includes("admissions.manage") || roleCode === "RECEPTIONIST")) ||
      (pathname.startsWith("/admin/staff") && (activePerms.includes("hr.manage") || roleCode === "HR_MANAGER" || roleCode === "HR_EXECUTIVE")) ||
      (pathname.startsWith("/admin/payroll") && (activePerms.includes("payroll.approve") || roleCode === "HR_MANAGER")) ||
      (pathname.startsWith("/admin/audit-logs") && activePerms.includes("audit.view")) ||
      (pathname.startsWith("/admin/communication") && (roleCode === "TPO" || roleCode === "CEO_DIRECTOR" || roleCode === "OWNER_CHAIRMAN" || roleCode === "CENTRAL_ADMIN")) ||
      (pathname.startsWith("/gatekeeper") && (activePerms.includes("gatepass.verify") || roleCode === "WARDEN"));
    if (!matchesPrefix(pathname, allowed) && !hasOpsSubpageAccess) {
      return redirectTo(getHomeRouteForSession(session.role, session.activeRoleCode));
    }
  }

  requestHeaders.set("x-user-id", session.userId);
  requestHeaders.set("x-user-role", session.role);
  if (session.schoolId) {
    requestHeaders.set("x-school-id", session.schoolId);
  }

  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
