import { NextRequest, NextResponse } from "next/server";
import {
  getSession,
  SESSION_COOKIE_NAME,
  signSessionToken,
  signShortLivedToken,
  verifyShortLivedToken,
  type SessionPayload,
} from "@/lib/auth";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { getRequestOrigin, getRequestProto } from "@/lib/host";

function sanitizeNextPath(raw: string | null, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) {
    return fallback;
  }
  return trimmed;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);
  const isHttps = getRequestProto(req.headers) === "https";
  const bridgeParam = req.nextUrl.searchParams.get("bridge");
  const tenantSlug = req.headers.get("x-tenant-slug");

  // Flow A: WebView directly loads ?bridge=<token>&next=/path
  if (bridgeParam) {
    const bridge = await verifyShortLivedToken<{
      session: SessionPayload;
      tenantSlug: string | null;
    }>(bridgeParam);

    if (!bridge?.session?.userId) {
      return NextResponse.json({ error: "Invalid or expired bridge token" }, { status: 401 });
    }
    if (tenantSlug && bridge.tenantSlug && bridge.tenantSlug !== tenantSlug) {
      return NextResponse.json({ error: "Tenant mismatch" }, { status: 403 });
    }

    const nextPath = sanitizeNextPath(
      req.nextUrl.searchParams.get("next"),
      ROLE_HOME_ROUTE[bridge.session.role] ?? "/"
    );
    const cookieJwt = await signSessionToken(bridge.session);
    const response = NextResponse.redirect(new URL(nextPath, origin));
    response.cookies.set(SESSION_COOKIE_NAME, cookieJwt, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  }

  // Flow B: Mobile app calls with Authorization: Bearer <jwt>
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role === "SUPER_ADMIN") {
    return NextResponse.json({ error: "Forbidden on school tenant" }, { status: 403 });
  }
  if (tenantSlug && session.schoolSlug !== tenantSlug) {
    return NextResponse.json({ error: "Tenant mismatch" }, { status: 403 });
  }

  const nextPath = sanitizeNextPath(
    req.nextUrl.searchParams.get("next"),
    ROLE_HOME_ROUTE[session.role] ?? "/"
  );

  const cookieJwt = await signSessionToken(session);
  const bridgeToken = await signShortLivedToken(
    { session, tenantSlug: session.schoolSlug },
    "2m"
  );

  const redirectUrl = `${origin}${nextPath}`;
  const bridgeUrl = `${origin}/api/mobile/webview-session?bridge=${encodeURIComponent(
    bridgeToken
  )}&next=${encodeURIComponent(nextPath)}`;

  const response = NextResponse.json({
    ok: true,
    redirectUrl,
    bridgeUrl,
  });

  response.cookies.set(SESSION_COOKIE_NAME, cookieJwt, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
