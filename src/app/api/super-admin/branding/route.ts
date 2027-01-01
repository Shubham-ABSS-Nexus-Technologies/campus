import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getCachedPlatformBranding,
  invalidatePlatformBrandingCache,
} from "@/lib/tenant-cache";
import {
  hexColorSchema,
  parseValidatedJson,
  safeUploadUrlSchema,
  shortTextSchema,
} from "@/lib/validation";

const brandingPatchSchema = z.object({
  platformName: shortTextSchema.optional().nullable().or(z.literal("")),
  logoUrl: safeUploadUrlSchema.optional().nullable().or(z.literal("")),
  loginBgUrl: safeUploadUrlSchema.optional().nullable().or(z.literal("")),
  primaryColor: hexColorSchema.optional().nullable().or(z.literal("")),
});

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
    const parsed = await parseValidatedJson(req, brandingPatchSchema);
    if (!parsed.ok) return parsed.response;

    const platformName = parsed.data.platformName || "CampusCore Platform Control";
    const logoUrl = parsed.data.logoUrl || null;
    const loginBgUrl = parsed.data.loginBgUrl || null;
    const primaryColor = parsed.data.primaryColor || "#dc2626";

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
