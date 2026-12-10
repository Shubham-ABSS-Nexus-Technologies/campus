import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`school-lookup:${ip}`, 40, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many searches. Please wait a moment." },
        { status: 429 }
      );
    }

    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();
    if (q.length < 2) {
      return NextResponse.json({ schools: [] });
    }

    const normalizedSlug = q
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-|-$/g, "");

    const schools = await prisma.school.findMany({
      where: {
        isActive: true,
        OR: [
          { slug: { equals: normalizedSlug, mode: "insensitive" } },
          { slug: { contains: normalizedSlug, mode: "insensitive" } },
          { name: { contains: q, mode: "insensitive" } },
        ],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        board: true,
      },
      orderBy: { name: "asc" },
      take: 8,
    });

    return NextResponse.json({ schools });
  } catch (err) {
    console.error("School lookup error:", err);
    return NextResponse.json({ error: "Search failed" }, { status: 500 });
  }
}
