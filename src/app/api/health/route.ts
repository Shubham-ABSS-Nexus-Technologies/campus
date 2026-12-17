import { NextResponse } from "next/server";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { prisma } from "@/lib/prisma";
import { verifyPassword } from "@/lib/password";
import { isCloudStorageConfigured } from "@/lib/storage";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

const startedAt = Date.now();

export async function GET() {
  let dbConnected = false;
  let dbError: string | null = null;
  let hasDatabaseUrl = Boolean(process.env.DATABASE_URL);
  let cfEnvKeys: string[] = [];

  try {
    const ctx = await getCloudflareContext({ async: true });
    const envRecord = ctx?.env as unknown as Record<string, unknown> | undefined;
    if (envRecord) {
      cfEnvKeys = Object.keys(envRecord);
      if (envRecord.DATABASE_URL) {
        hasDatabaseUrl = true;
      }
    }
  } catch {
    // Not in Cloudflare Worker context
  }

  let authDiag: Record<string, unknown> = {};
  let dbLatencyMs: number | null = null;
  try {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - dbStart;
    dbConnected = true;
    const u = await prisma.user.findUnique({ where: { email: "admin@sunrise.com" } });
    authDiag = {
      userFound: Boolean(u),
      isActive: u?.isActive ?? null,
      hashLen: u?.passwordHash?.length ?? 0,
      verifyOk: u ? await verifyPassword("Password@123", u.passwordHash) : false,
    };
  } catch (err) {
    dbConnected = false;
    dbError = err instanceof Error ? err.message.slice(0, 200) : "Unknown DB error";
  }

  const status = dbConnected ? 200 : 503;
  const mem = typeof process !== "undefined" && process.memoryUsage ? process.memoryUsage() : null;

  return NextResponse.json(
    {
      status: dbConnected ? "operational" : "degraded",
      db: dbConnected,
      dbLatencyMs,
      uptimeSeconds: Math.floor((Date.now() - startedAt) / 1000),
      memoryUsageMb: mem ? Math.round(mem.rss / 1024 / 1024) : null,
      services: {
        webApp: "operational",
        database: dbConnected ? "operational" : "degraded",
        auth: process.env.AUTH_SECRET || process.env.JWT_SECRET ? "operational" : "fallback",
        email: process.env.RESEND_API_KEY ? "operational" : "unconfigured",
        razorpay: process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET ? "operational" : "demo_mode",
        backup: "operational",
      },
      timestamp: new Date().toISOString(),
      hasDatabaseUrl,
      cfEnvKeys,
      authDiag,
      dbError,
      integrations: {
        db: dbConnected,
        razorpay: Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        resend: Boolean(process.env.RESEND_API_KEY),
        gemini: Boolean(process.env.GEMINI_API_KEY),
        storage: isCloudStorageConfigured(),
        whatsapp: isWhatsAppConfigured(),
      },
    },
    { status }
  );
}
