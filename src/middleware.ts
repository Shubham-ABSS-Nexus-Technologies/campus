import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, SESSION_COOKIE_NAME } from "./lib/auth";
import { ROLE_ALLOWED_PREFIXES, ROLE_HOME_ROUTE } from "./lib/rbac";

const PUBLIC_PATHS = [
  "/",
  "/login",
  "/book-demo",
  "/admission-enquiry",
  "/manifest.webmanifest",
  "/api/auth/login",
  "/api/auth/logout",
  "/api/admissions/enquiry",
  "/api/leads",
  "/api/webhooks/razorpay",
  "/api/health",
];

const DASHBOARD_PREFIXES = [
  "/super-admin",
  "/admin",
  "/teacher",
  "/student",
  "/parent",
  "/accountant",
  "/gatekeeper",
  "/ops",
];

function extractTenantSlug(host: string | null): string | null {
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

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (
    pathname.startsWith("/_next") ||
    pathname.startsWith("/favicon.ico") ||
    pathname.startsWith("/icons/") ||
    pathname.includes(".")
  ) {
    return NextResponse.next();
  }

  const tenantSlug = extractTenantSlug(request.headers.get("host"));
  const requestHeaders = new Headers(request.headers);
  if (tenantSlug) {
    requestHeaders.set("x-tenant-slug", tenantSlug);
  }

  const isPublic = PUBLIC_PATHS.some((p) =>
    p === "/" ? pathname === "/" : pathname === p || pathname.startsWith(`${p}/`)
  );
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = token ? await verifySessionToken(token) : null;

  // Redirect authenticated users away from /login to their role portal
  if (pathname === "/login" && session) {
    return NextResponse.redirect(new URL(ROLE_HOME_ROUTE[session.role], request.url));
  }

  if (isPublic) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }

  if (!session) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (tenantSlug && session.role !== "SUPER_ADMIN" && session.schoolSlug !== tenantSlug) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Tenant mismatch" }, { status: 403 });
    }
    return NextResponse.redirect(new URL("/login?error=tenant_mismatch", request.url));
  }

  const isDashboardRoute = DASHBOARD_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
  if (isDashboardRoute && !pathname.startsWith("/ops")) {
    const allowed = ROLE_ALLOWED_PREFIXES[session.role] ?? [];
    const hasAccess = allowed.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    );
    if (!hasAccess) {
      return NextResponse.redirect(new URL(ROLE_HOME_ROUTE[session.role], request.url));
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
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
