import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const pushTokenSchema = z.object({
  token: z.string().min(10).max(512),
  platform: z.enum(["android", "ios", "web"]).default("android"),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);

    const parsed = pushTokenSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid push token and platform are required." },
        { status: 400 }
      );
    }

    const saved = await prisma.devicePushToken.upsert({
      where: {
        userId_token: {
          userId: session.userId,
          token: parsed.data.token.trim(),
        },
      },
      update: {
        platform: parsed.data.platform,
        schoolId,
      },
      create: {
        schoolId,
        userId: session.userId,
        token: parsed.data.token.trim(),
        platform: parsed.data.platform,
      },
      select: {
        id: true,
        platform: true,
        updatedAt: true,
      },
    });

    return NextResponse.json({ ok: true, device: saved });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Error";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : 400 }
    );
  }
}
