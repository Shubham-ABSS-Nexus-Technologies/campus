import { NextRequest } from "next/server";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { EDGE_PUBLIC_CACHE_CONTROL, jsonWithEtag } from "@/lib/http-cache";

export async function GET(req: NextRequest) {
  const branding = await getCachedPlatformBranding();
  return jsonWithEtag(
    req,
    {
      platformName: branding.platformName,
      logoUrl: branding.logoUrl,
      primaryColor: branding.primaryColor,
    },
    { cacheControl: EDGE_PUBLIC_CACHE_CONTROL }
  );
}
