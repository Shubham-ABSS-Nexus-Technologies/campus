import { execFile } from "child_process";
import { mkdir, readdir, stat, unlink, writeFile } from "fs/promises";
import path from "path";
import { promisify } from "util";
import zlib from "zlib";
import { PrismaClient } from "@prisma/client";
import { createS3PresignedPutUrl, isCloudStorageConfigured } from "../src/lib/storage";
import { fetchWithTimeout } from "../src/lib/timeout";

const execFileAsync = promisify(execFile);
const RETENTION_COUNT = 14;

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

async function pruneOldBackups(dir: string) {
  const entries = await readdir(dir);
  const backupFiles = entries.filter((f) => f.endsWith(".sql.gz") || f.endsWith(".json.gz"));
  if (backupFiles.length <= RETENTION_COUNT) return;

  const withTimes = await Promise.all(
    backupFiles.map(async (name) => {
      const full = path.join(dir, name);
      const st = await stat(full);
      return { name, full, mtimeMs: st.mtimeMs };
    })
  );
  withTimes.sort((a, b) => b.mtimeMs - a.mtimeMs);
  for (const stale of withTimes.slice(RETENTION_COUNT)) {
    await unlink(stale.full).catch(() => {});
  }
}

async function runPgDump(dbUrl: string): Promise<Buffer | null> {
  try {
    const { stdout } = await execFileAsync("pg_dump", [dbUrl, "--no-owner", "--no-acl"], {
      maxBuffer: 128 * 1024 * 1024,
      encoding: "buffer",
    });
    return stdout as unknown as Buffer;
  } catch {
    return null;
  }
}

async function buildJsonSnapshot(): Promise<Buffer> {
  const prisma = new PrismaClient();
  try {
    const [schools, users, academicYears, classes, students, invoices, payments, attendance] =
      await Promise.all([
        prisma.school.findMany({
          select: {
            id: true,
            name: true,
            slug: true,
            board: true,
            city: true,
            isActive: true,
            subscriptionPlan: true,
            institutionType: true,
            createdAt: true,
          },
        }),
        prisma.user.findMany({
          select: { id: true, schoolId: true, name: true, email: true, role: true, isActive: true },
        }),
        prisma.academicYear.findMany(),
        prisma.classLevel.findMany(),
        prisma.studentProfile.findMany({
          select: {
            id: true,
            schoolId: true,
            sectionId: true,
            admissionNumber: true,
            firstName: true,
            lastName: true,
            status: true,
            admissionDate: true,
          },
        }),
        prisma.feeInvoice.findMany({ take: 10000 }),
        prisma.feePayment.findMany({ take: 10000 }),
        prisma.attendanceRecord.findMany({ take: 25000 }),
      ]);

    const payload = JSON.stringify({
      exportedAt: new Date().toISOString(),
      format: "campuscore-prisma-snapshot-v1",
      counts: {
        schools: schools.length,
        users: users.length,
        students: students.length,
        invoices: invoices.length,
        payments: payments.length,
        attendance: attendance.length,
      },
      data: { schools, users, academicYears, classes, students, invoices, payments, attendance },
    });
    return Buffer.from(payload, "utf8");
  } finally {
    await prisma.$disconnect();
  }
}

export async function runAutomatedBackup() {
  const dbUrl = process.env.DATABASE_URL?.trim();
  if (!dbUrl) {
    throw new Error("DATABASE_URL is missing");
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupDir = await resolveBackupDir();

  const pgSql = await runPgDump(dbUrl);
  const isSql = Boolean(pgSql && pgSql.length > 0);
  const rawBuffer = isSql ? (pgSql as Buffer) : await buildJsonSnapshot();
  const gzBuffer = zlib.gzipSync(rawBuffer, { level: 6 });

  const fileName = isSql
    ? `campuscore-pg-${stamp}.sql.gz`
    : `campuscore-snapshot-${stamp}.json.gz`;
  const localPath = path.join(backupDir, fileName);
  await writeFile(localPath, gzBuffer);
  await pruneOldBackups(backupDir);

  let s3Uploaded = false;
  if (isCloudStorageConfigured()) {
    try {
      const presigned = await createS3PresignedPutUrl({
        schoolId: "_platform",
        fileName,
        contentType: "application/gzip",
        category: "backups",
      });
      const putRes = await fetchWithTimeout(presigned.uploadUrl, {
        method: "PUT",
        timeoutMs: 30_000,
        headers: { "Content-Type": "application/gzip" },
        body: new Uint8Array(gzBuffer),
      });
      s3Uploaded = putRes.ok;
    } catch {
      s3Uploaded = false;
    }
  }

  return {
    ok: true,
    mode: isSql ? "pg_dump" : "prisma_snapshot",
    fileName,
    localPath,
    bytesCompressed: gzBuffer.length,
    s3Uploaded,
    retentionCount: RETENTION_COUNT,
  };
}

if (require.main === module) {
  runAutomatedBackup()
    .then((res) => {
      console.log(JSON.stringify({ event: "db_backup_complete", ...res }));
    })
    .catch((err) => {
      console.error(JSON.stringify({ event: "db_backup_failed", error: err instanceof Error ? err.message : String(err) }));
      process.exit(1);
    });
}
