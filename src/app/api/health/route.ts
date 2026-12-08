import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const startedAt = Date.now();

export async function GET() {
  let dbConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  const status = dbConnected ? 200 : 503;

  return NextResponse.json(
    {
      status: dbConnected ? "ok" : "degraded",
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      timestamp: new Date().toISOString(),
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
