import { NextResponse } from "next/server";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";

export async function GET() {
  const branding = await getCachedPlatformBranding();
  return NextResponse.json(
    {
      platformName: branding.platformName,
      logoUrl: branding.logoUrl,
      primaryColor: branding.primaryColor,
    },
    {
      headers: {
        "Cache-Control": "public, max-age=60, stale-while-revalidate=120",
      },
    }
  );
}
