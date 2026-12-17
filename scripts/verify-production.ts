import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("=== CampusCore Production Verification ===");

  const requiredEnv = ["DATABASE_URL"];
  const secretOk = Boolean(process.env.AUTH_SECRET || process.env.JWT_SECRET);
  for (const key of requiredEnv) {
    if (!process.env[key]) {
      console.error(`[FAIL] Missing required env var: ${key}`);
      process.exitCode = 1;
    } else {
      console.log(`[OK] ${key} is set`);
    }
  }
  console.log(secretOk ? "[OK] AUTH_SECRET / JWT_SECRET is set" : "[WARN] Using fallback dev JWT secret");

  const optionalKeys = ["RESEND_API_KEY", "RAZORPAY_KEY_SECRET", "TURNSTILE_SECRET", "GEMINI_API_KEY"];
  for (const key of optionalKeys) {
    console.log(process.env[key] ? `[OK] ${key} configured` : `[WARN] ${key} not set (fallback mode active)`);
  }

  try {
    const [schools, users, invoices, attendance, sunrise, superAdmin] = await Promise.all([
      prisma.school.count(),
      prisma.user.count(),
      prisma.feeInvoice.count(),
      prisma.attendanceRecord.count(),
      prisma.school.findUnique({ where: { slug: "sunrise" }, select: { id: true, isActive: true } }),
      prisma.user.findFirst({ where: { role: "SUPER_ADMIN", isActive: true }, select: { email: true } }),
    ]);

    console.log(`[OK] PostgreSQL connected | schools=${schools}, users=${users}, invoices=${invoices}, attendance=${attendance}`);
    console.log(sunrise ? `[OK] Demo tenant 'sunrise' active=${sunrise.isActive}` : "[WARN] Demo tenant 'sunrise' not found (run npm run db:seed)");
    console.log(superAdmin ? `[OK] Super Admin present (${superAdmin.email})` : "[WARN] No active SUPER_ADMIN user found");
  } catch (err) {
    console.error("[FAIL] Database check failed:", err);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

void main();
