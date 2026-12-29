import { NextRequest, NextResponse } from "next/server";
import zlib from "zlib";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/prisma";
import { logError, logInfo, observeApi } from "@/lib/logger";
import { createS3PresignedPutUrl, isCloudStorageConfigured } from "@/lib/storage";
import { fetchWithTimeout } from "@/lib/timeout";
import { pruneOldBackups } from "@/lib/backup-prune";

async function resolveBackupDir(): Promise<string> {
  const configured = process.env.BACKUP_DIR?.trim() || "/home/ubuntu/campuscore-backups";
  try {
    await mkdir(configured, { recursive: true });
    return configured;
  } catch {
    const localFallback = path.join(process.cwd(), ".backups");
    await mkdir(localFallback, { recursive: true });
    return localFallback;
  }
}

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/cron/backup", method: "POST" }, async () => {
    const cronSecret = process.env.CRON_SECRET?.trim();
    const auth = req.headers.get("authorization") ?? "";
    if (!cronSecret || auth !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const [schools, users, students, invoices, payments] = await Promise.all([
        prisma.school.findMany({
          select: { id: true, name: true, slug: true, isActive: true, subscriptionPlan: true },
        }),
        prisma.user.findMany({
          select: { id: true, schoolId: true, name: true, email: true, role: true, isActive: true },
        }),
        prisma.studentProfile.findMany({
          select: { id: true, schoolId: true, admissionNumber: true, firstName: true, lastName: true, status: true },
        }),
        prisma.feeInvoice.findMany({ take: 10000 }),
        prisma.feePayment.findMany({ take: 10000 }),
      ]);

      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const fileName = `campuscore-cron-${stamp}.json.gz`;
      const gzBuffer = zlib.gzipSync(
        Buffer.from(
          JSON.stringify({
            exportedAt: new Date().toISOString(),
            data: { schools, users, students, invoices, payments },
          }),
          "utf8"
        )
      );

      const dir = await resolveBackupDir();
      const localPath = path.join(dir, fileName);
      await writeFile(localPath, gzBuffer);
      await pruneOldBackups(dir);

      let s3Uploaded = false;
      if (isCloudStorageConfigured()) {
        const presigned = await createS3PresignedPutUrl({
          schoolId: "_platform",
          fileName,
          contentType: "application/gzip",
          category: "backups",
        });
        const putRes = await fetchWithTimeout(presigned.uploadUrl, {
          method: "PUT",
          timeoutMs: 25_000,
          headers: { "Content-Type": "application/gzip" },
          body: new Uint8Array(gzBuffer),
        });
        s3Uploaded = putRes.ok;
      }

      logInfo({
        event: "cron_backup_complete",
        meta: { fileName, bytesCompressed: gzBuffer.length, s3Uploaded },
      });

      return NextResponse.json({
        ok: true,
        fileName,
        bytesCompressed: gzBuffer.length,
        s3Uploaded,
      });
    } catch (err) {
      logError({
        event: "cron_backup_failed",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Backup failed" }, { status: 500 });
    }
  });
}
