import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { getAppDomain } from "@/lib/host";
import { EDGE_PUBLIC_CACHE_CONTROL, jsonWithEtag } from "@/lib/http-cache";

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`mobile-bootstrap:${ip}`, 60, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again shortly." },
        { status: 429 }
      );
    }

    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
    const tenantSlugHeader = req.headers.get("x-tenant-slug");
    const effectiveQuery = q || tenantSlugHeader || "";

    const normalizedSlug = effectiveQuery
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");

    const schools = await prisma.school.findMany({
      where: {
        isActive: true,
        ...(effectiveQuery.length >= 1
          ? {
              OR: [
                { slug: { equals: normalizedSlug, mode: "insensitive" } },
                { slug: { contains: normalizedSlug, mode: "insensitive" } },
                { name: { contains: effectiveQuery, mode: "insensitive" } },
                { city: { contains: effectiveQuery, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        slug: true,
        name: true,
        logoUrl: true,
        board: true,
        city: true,
      },
      orderBy: { name: "asc" },
      take: 15,
    });

    const appDomain = getAppDomain();
    const prodDomain = appDomain === "localhost" ? "campuscore.website" : appDomain;

    return jsonWithEtag(
      req,
      {
        schools: schools.map((s) => ({
          ...s,
          primaryColor: "#dc2626",
          portalUrl: `https://${s.slug}.${prodDomain}`,
        })),
      },
      { cacheControl: EDGE_PUBLIC_CACHE_CONTROL }
    );
  } catch (err) {
    console.error("Mobile bootstrap error:", err);
    return NextResponse.json({ error: "Failed to load schools" }, { status: 500 });
  }
}
