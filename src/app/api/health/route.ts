import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const startedAt = Date.now();

export async function GET() {
  let dbConnected = false;
  let dbError: string | null = null;
  let hasDatabaseUrl = Boolean(process.env.DATABASE_URL);

  if (!hasDatabaseUrl) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { getCloudflareContext } = require("@opennextjs/cloudflare");
      const ctx = getCloudflareContext();
      hasDatabaseUrl = Boolean(ctx?.env?.DATABASE_URL);
    } catch {
      // ignore
    }
  }

  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch (err) {
    dbConnected = false;
    dbError = err instanceof Error ? err.message.slice(0, 200) : "Unknown DB error";
  }

  const status = dbConnected ? 200 : 503;

  return NextResponse.json(
    {
      status: dbConnected ? "ok" : "degraded",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
      hasDatabaseUrl,
      dbError,
      integrations: {
        db: dbConnected,
        razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        resend: Boolean(process.env.RESEND_API_KEY),
        gemini: Boolean(process.env.GEMINI_API_KEY),
      },
    },
    { status }
  );
}
