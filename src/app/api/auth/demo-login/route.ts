import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { signShortLivedToken, verifyShortLivedToken } from "@/lib/auth";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

const ALLOWED_DEMO_EMAILS = new Set([
  "admin@sunrise.com",
  "teacher@sunrise.com",
  "student@sunrise.com",
  "accountant@sunrise.com",
  "warden@sunrise.com",
  "parent@sunrise.com",
  "gatekeeper@sunrise.com",
]);

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`demo-login:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Wait a minute." }, { status: 429 });
    }
    const host = getRequestHost(req.headers) ?? "";
    const hostname = host.split(":")[0].toLowerCase().trim();
    const isDemoHost =
      hostname.startsWith("demo.") ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.endsWith(".localhost");

    if (!isDemoHost && process.env.ENABLE_DEMO_LOGIN !== "true") {
      return NextResponse.json(
        { error: "Demo login is only enabled on demo.campuscore.website." },
        { status: 403 }
      );
    }

    const unlockCookie = req.cookies.get("cc_demo_unlocked")?.value;
    const unlockPayload = unlockCookie
      ? await verifyShortLivedToken<{ unlocked?: boolean; purpose?: string }>(unlockCookie)
      : null;

    if (!unlockPayload?.unlocked || unlockPayload.purpose !== "demo_sandbox") {
      return NextResponse.json(
        { error: "Demo sandbox is locked. Please unlock with your details first." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const email = String(body?.email ?? "").toLowerCase().trim();
    if (!ALLOWED_DEMO_EMAILS.has(email)) {
      return NextResponse.json(
        { error: "Selected account is not part of the public demo sandbox." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findFirst({
      where: { email, school: { slug: "sunrise" } },
      include: { school: { select: { slug: true, isActive: true } } },
    });

    if (!user || !user.isActive || !user.school || !user.school.isActive) {
      return NextResponse.json(
        { error: "Demo account is not seeded yet. Please run database seed." },
        { status: 404 }
      );
    }

    const exchangeToken = await signShortLivedToken({
      userId: user.id,
      zone: "SCHOOL_TENANT",
      tenantSlug: user.school.slug,
    });

    const redirectTo = buildSubdomainUrl(
      user.school.slug,
      `/api/auth/google/exchange?token=${encodeURIComponent(exchangeToken)}`,
      host
    );

    return NextResponse.json({ ok: true, redirectTo });
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json({ error: "Demo login failed" }, { status: 500 });
  }
}
