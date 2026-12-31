import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { signShortLivedToken, verifyShortLivedToken } from "@/lib/auth";
import {
  getGoogleCallbackUrl,
  getRequestHost,
  getRequestOrigin,
  type HostZone,
} from "@/lib/host";
import { buildAuthUserWhere } from "@/lib/user-uniqueness";

interface OAuthStatePayload {
  origin: string;
  zone: HostZone;
  tenantSlug: string | null;
}

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  const stateToken = req.nextUrl.searchParams.get("state");
  const oauthError = req.nextUrl.searchParams.get("error");

  const state = stateToken
    ? await verifyShortLivedToken<OAuthStatePayload>(stateToken)
    : null;
  const targetOrigin = state?.origin ?? getRequestOrigin(req.headers);

  if (oauthError || !code || !state) {
    return NextResponse.redirect(`${targetOrigin}/login?error=google_auth_failed`);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${targetOrigin}/login?error=google_not_configured`);
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: getGoogleCallbackUrl(getRequestHost(req.headers)),
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return NextResponse.redirect(`${targetOrigin}/login?error=google_auth_failed`);
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return NextResponse.redirect(`${targetOrigin}/login?error=google_auth_failed`);
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!userInfoRes.ok) {
      return NextResponse.redirect(`${targetOrigin}/login?error=google_auth_failed`);
    }

    const profile = (await userInfoRes.json()) as {
      email?: string;
      verified_email?: boolean;
    };

    if (!profile.email || profile.verified_email === false) {
      return NextResponse.redirect(`${targetOrigin}/login?error=google_auth_failed`);
    }

    const user = await prisma.user.findFirst({
      where: buildAuthUserWhere(profile.email, {
        zone: state.zone,
        tenantSlug: state.tenantSlug,
      }),
      include: { school: true },
    });

    if (!user || !user.isActive) {
      return NextResponse.redirect(`${targetOrigin}/login?error=account_not_found`);
    }

    if (state.zone === "PLATFORM_ADMIN" && user.role !== "SUPER_ADMIN") {
      return NextResponse.redirect(`${targetOrigin}/login?error=super_admin_only`);
    }

    if (state.zone === "SCHOOL_TENANT") {
      if (user.role === "SUPER_ADMIN") {
        return NextResponse.redirect(`${targetOrigin}/login?error=super_admin_blocked`);
      }
      if (state.tenantSlug && user.school?.slug !== state.tenantSlug) {
        return NextResponse.redirect(`${targetOrigin}/login?error=tenant_mismatch`);
      }
    }

    if (user.school && !user.school.isActive) {
      return NextResponse.redirect(`${targetOrigin}/login?error=school_suspended`);
    }

    const exchangeToken = await signShortLivedToken(
      {
        userId: user.id,
        zone: state.zone,
        tenantSlug: state.tenantSlug,
      },
      "2m"
    );

    return NextResponse.redirect(
      `${targetOrigin}/api/auth/google/exchange?token=${encodeURIComponent(exchangeToken)}`
    );
  } catch (err) {
    console.error("Google OAuth callback error:", err);
    return NextResponse.redirect(`${targetOrigin}/login?error=google_auth_failed`);
  }
}
