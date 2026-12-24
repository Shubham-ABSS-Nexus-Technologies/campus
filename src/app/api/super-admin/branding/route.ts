import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getCachedPlatformBranding,
  invalidatePlatformBrandingCache,
} from "@/lib/tenant-cache";

export async function GET() {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const branding = await getCachedPlatformBranding();
    return NextResponse.json({ branding });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: "Failed to load platform branding" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();

    const platformName =
      typeof body.platformName === "string" && body.platformName.trim()
        ? body.platformName.trim()
        : "CampusCore Platform Control";
    const logoUrl =
      typeof body.logoUrl === "string" && body.logoUrl.trim() ? body.logoUrl.trim() : null;
    const loginBgUrl =
      typeof body.loginBgUrl === "string" && body.loginBgUrl.trim() ? body.loginBgUrl.trim() : null;
    const primaryColor =
      typeof body.primaryColor === "string" && /^#[0-9a-fA-F]{3,8}$/.test(body.primaryColor.trim())
        ? body.primaryColor.trim()
        : "#dc2626";

    const branding = await prisma.platformBranding.upsert({
      where: { id: "default" },
      update: { platformName, logoUrl, loginBgUrl, primaryColor },
      create: { id: "default", platformName, logoUrl, loginBgUrl, primaryColor },
    });

    invalidatePlatformBrandingCache();
    return NextResponse.json({ branding });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed";
    if (msg === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (msg === "FORBIDDEN") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: "Failed to save platform branding" }, { status: 500 });
  }
}
