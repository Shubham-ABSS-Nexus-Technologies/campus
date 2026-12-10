import { NextRequest, NextResponse } from "next/server";
import { classifyHost, getGoogleCallbackUrl } from "@/lib/host";
import { signShortLivedToken } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const host = req.headers.get("host");
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(new URL("/login?error=google_not_configured", req.url));
  }

  const classified = classifyHost(host, req.nextUrl.searchParams.get("mode"));
  const protocol =
    classified.hostname === "localhost" ||
    classified.hostname.endsWith(".localhost") ||
    classified.hostname === "127.0.0.1"
      ? "http"
      : "https";
  const origin = `${protocol}://${host ?? "localhost:3000"}`;

  const state = await signShortLivedToken(
    {
      origin,
      zone: classified.zone,
      tenantSlug: classified.tenantSlug,
      nonce: crypto.randomUUID(),
    },
    "5m"
  );

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: getGoogleCallbackUrl(host),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
}
