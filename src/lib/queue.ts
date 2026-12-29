import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { logError, logInfo } from "./logger";
import { sendEmail } from "./mail";
import { generateClassInvoicesCore } from "./fee-billing";

export type JobType =
  | "BULK_FEE_REMINDERS"
  | "BULK_CLASS_INVOICES"
  | "PRUNE_IDEMPOTENCY"
  | "TENANT_DIGEST";

export interface EnqueueJobParams {
  schoolId?: string | null;
  userId?: string | null;
  type: JobType;
  payload: Record<string, unknown>;
  maxAttempts?: number;
  runAfter?: Date;
}

export async function enqueueJob(params: EnqueueJobParams) {
  return prisma.backgroundJob.create({
    data: {
      schoolId: params.schoolId ?? null,
      userId: params.userId ?? null,
      type: params.type,
      status: "PENDING",
      payload: params.payload as Prisma.InputJsonValue,
      maxAttempts: params.maxAttempts ?? 3,
      runAfter: params.runAfter ?? new Date(),
    },
  });
}

async function executeJob(
  type: string,
  schoolId: string | null,
  userId: string | null,
  payload: Record<string, unknown>
) {
  if (type === "PRUNE_IDEMPOTENCY") {
    const deleted = await prisma.idempotencyRecord.deleteMany({
      where: { expiresAt: { lt: new Date() } },
    });
    return { prunedIdempotencyRecords: deleted.count };
  }

  if (type === "BULK_CLASS_INVOICES") {
    if (!schoolId) throw new Error("schoolId required for BULK_CLASS_INVOICES");
    return generateClassInvoicesCore({
      schoolId,
      actorUserId: userId ?? "SYSTEM",
      academicYearId: String(payload.academicYearId ?? ""),
      classLevelId: String(payload.classLevelId ?? "ALL"),
      title: String(payload.title ?? "Class Fee Bill"),
      dueDate: String(payload.dueDate ?? new Date().toISOString().slice(0, 10)),
      feeHeadIds: Array.isArray(payload.feeHeadIds) ? payload.feeHeadIds.map(String) : undefined,
      includeTransport: payload.includeTransport !== false,
      transportFeeAmount: Number(payload.transportFeeAmount ?? 0),
      applyScholarships: payload.applyScholarships !== false,
    });
  }

  if (type === "BULK_FEE_REMINDERS") {
    if (!schoolId) throw new Error("schoolId required for BULK_FEE_REMINDERS");
    const limit = Math.min(250, Math.max(1, Number(payload.limit ?? 100)));
    const pendingInvoices = await prisma.feeInvoice.findMany({
      where: { schoolId, status: { in: ["PENDING", "PARTIAL"] } },
      include: {
        school: { select: { name: true, slug: true } },
        student: {
          include: {
            user: { select: { email: true } },
            parents: {
              include: { parent: { include: { user: { select: { email: true } } } } },
              take: 1,
            },
          },
        },
      },
      orderBy: { dueDate: "asc" },
      take: limit,
    });

    let sent = 0;
    for (const inv of pendingInvoices) {
      const to = inv.student.parents[0]?.parent.user?.email ?? inv.student.user?.email;
      if (!to) continue;
      const dueAmt = Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount));
      if (dueAmt <= 0) continue;
      const res = await sendEmail({
        to,
        subject: `Fee Due Reminder (${inv.invoiceNumber}) — ${inv.school.name}`,
        html: `<p>Dear Parent/Student,</p><p>Fee invoice <strong>${inv.invoiceNumber}</strong> (${inv.title}) has an outstanding due of <strong>₹${dueAmt.toLocaleString("en-IN")}</strong>.</p>`,
      });
      if (res.ok) sent++;
    }
    return { scanned: pendingInvoices.length, remindersSent: sent };
  }

  if (type === "TENANT_DIGEST") {
    if (!schoolId) throw new Error("schoolId required for TENANT_DIGEST");
    const [students, pendingInvoices] = await Promise.all([
      prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
      prisma.feeInvoice.count({ where: { schoolId, status: { in: ["PENDING", "PARTIAL"] } } }),
    ]);
    return { activeStudents: students, pendingInvoices };
  }

  throw new Error(`Unsupported job type: ${type}`);
}

/**
 * Multi-server safe job processor: claims each due PENDING job via atomic
 * conditional updateMany (`status: "PENDING"` -> `"PROCESSING"`) before executing.
 */
export async function claimAndProcessJobs(batchSize = 10) {
  const now = new Date();
  const candidates = await prisma.backgroundJob.findMany({
    where: {
      status: "PENDING",
      runAfter: { lte: now },
    },
    orderBy: [{ runAfter: "asc" }, { createdAt: "asc" }],
    take: batchSize,
  });

  let processed = 0;
  let completed = 0;
  let failed = 0;

  for (const job of candidates) {
    const claimed = await prisma.backgroundJob.updateMany({
      where: { id: job.id, status: "PENDING" },
      data: {
        status: "PROCESSING",
        startedAt: new Date(),
        attempts: { increment: 1 },
      },
    });
    if (claimed.count === 0) {
      // Another worker/server already claimed this job
      continue;
    }

    processed++;
    try {
      const result = await executeJob(
        job.type,
        job.schoolId,
        job.userId,
        (job.payload as Record<string, unknown>) ?? {}
      );
      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: "COMPLETED",
          result: result as Prisma.InputJsonValue,
          completedAt: new Date(),
          error: null,
        },
      });
      completed++;
      logInfo({
        event: "background_job_completed",
        schoolId: job.schoolId,
        meta: { jobId: job.id, type: job.type, result },
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : String(err);
      const nextAttempt = job.attempts + 1;
      const exhausted = nextAttempt >= job.maxAttempts;
      const backoffMs = Math.min(300_000, Math.pow(2, nextAttempt) * 15_000);

      await prisma.backgroundJob.update({
        where: { id: job.id },
        data: {
          status: exhausted ? "FAILED" : "PENDING",
          error: errMsg.slice(0, 500),
          runAfter: exhausted ? job.runAfter : new Date(Date.now() + backoffMs),
        },
      });
      failed++;
      logError({
        event: exhausted ? "background_job_failed" : "background_job_retry_scheduled",
        schoolId: job.schoolId,
        error: errMsg,
        meta: { jobId: job.id, type: job.type, attempt: nextAttempt, maxAttempts: job.maxAttempts },
      });
    }
  }

  return { scanned: candidates.length, processed, completed, failed };
}
