import { InvoiceStatus, PaymentStatus, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { logInfo } from "@/lib/logger";

export type SettlementSource = "WEBHOOK" | "VERIFY";

export interface SettleCandidateRow {
  id: string;
  schoolId: string;
  invoiceId: string;
  studentId: string;
  receiptNumber: string;
  amount: Prisma.Decimal | number;
  collectedById: string | null;
  status: PaymentStatus;
  transactionRef: string | null;
  invoiceTitle?: string;
}

export interface SettledPaymentRecord {
  id: string;
  schoolId: string;
  invoiceId: string;
  studentId: string;
  receiptNumber: string;
  amount: Prisma.Decimal | number;
  collectedById: string | null;
  status: PaymentStatus;
  transactionRef: string | null;
  paidAt: Date;
  remarks: string | null;
  invoiceTitle: string;
}

export interface SettleTransactionClient {
  findPendingPayments: (params: {
    orderId: string;
    schoolId?: string;
    invoiceIds?: string[];
  }) => Promise<Array<SettleCandidateRow & { invoice: { title: string } }>>;
  claimPendingPayment: (params: {
    id: string;
    nextRef: string;
    paidAt: Date;
    remarks: string;
  }) => Promise<number>;
  incrementInvoiceAndSyncStatus: (params: {
    invoiceId: string;
    incrementBy: number;
  }) => Promise<{ paidAmount: number; totalAmount: number; status: InvoiceStatus }>;
  getSettledPayment: (id: string) => Promise<SettledPaymentRecord | null>;
}

function createPrismaSettleRunner(
  db: typeof prisma = prisma
): <T>(fn: (tx: SettleTransactionClient) => Promise<T>) => Promise<T> {
  return (fn) =>
    db.$transaction(async (tx) => {
      const adapter: SettleTransactionClient = {
        async findPendingPayments({ orderId, schoolId, invoiceIds }) {
          return tx.feePayment.findMany({
            where: {
              transactionRef: orderId,
              status: PaymentStatus.PENDING,
              ...(schoolId ? { schoolId } : {}),
              ...(invoiceIds && invoiceIds.length > 0 ? { invoiceId: { in: invoiceIds } } : {}),
            },
            include: {
              invoice: { select: { title: true } },
            },
            orderBy: { id: "asc" },
          });
        },
        async claimPendingPayment({ id, nextRef, paidAt, remarks }) {
          const res = await tx.feePayment.updateMany({
            where: { id, status: PaymentStatus.PENDING },
            data: {
              status: PaymentStatus.SUCCESS,
              transactionRef: nextRef,
              paidAt,
              remarks,
            },
          });
          return res.count;
        },
        async incrementInvoiceAndSyncStatus({ invoiceId, incrementBy }) {
          // Atomic SQL increment ensures concurrent settlements never lose updates;
          // then synchronize InvoiceStatus against the updated DB total.
          const incremented = await tx.feeInvoice.update({
            where: { id: invoiceId },
            data: {
              paidAmount: { increment: incrementBy },
            },
            select: { paidAmount: true, totalAmount: true },
          });
          const paidAmount = Number(incremented.paidAmount);
          const totalAmount = Number(incremented.totalAmount);
          const status =
            paidAmount >= totalAmount ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;
          await tx.feeInvoice.update({
            where: { id: invoiceId },
            data: { status },
          });
          return { paidAmount, totalAmount, status };
        },
        async getSettledPayment(id) {
          const row = await tx.feePayment.findUnique({
            where: { id },
            include: { invoice: { select: { title: true } } },
          });
          if (!row) return null;
          return {
            id: row.id,
            schoolId: row.schoolId,
            invoiceId: row.invoiceId,
            studentId: row.studentId,
            receiptNumber: row.receiptNumber,
            amount: row.amount,
            collectedById: row.collectedById,
            status: row.status,
            transactionRef: row.transactionRef,
            paidAt: row.paidAt,
            remarks: row.remarks,
            invoiceTitle: row.invoice.title,
          };
        },
      };
      return fn(adapter);
    });
}

/**
 * Atomically claims and settles PENDING FeePayment rows for a Razorpay order.
 * Returns ONLY the rows actually claimed (`updateMany` count === 1) so callers
 * avoid duplicate invoice increments, audit entries, and receipt notifications.
 */
export async function settlePendingPayments(params: {
  orderId: string;
  paymentId?: string | null;
  schoolId?: string;
  invoiceIds?: string[];
  remarksPrefix?: string;
  runInTransaction?: <T>(fn: (tx: SettleTransactionClient) => Promise<T>) => Promise<T>;
}): Promise<SettledPaymentRecord[]> {
  const {
    orderId,
    paymentId,
    schoolId,
    invoiceIds,
    remarksPrefix = "Razorpay Verified",
    runInTransaction = createPrismaSettleRunner(prisma),
  } = params;

  if (!orderId) return [];

  return runInTransaction(async (tx) => {
    const pendingRows = await tx.findPendingPayments({
      orderId,
      schoolId,
      invoiceIds,
    });
    if (pendingRows.length === 0) {
      return [];
    }

    const now = new Date();
    const settled: SettledPaymentRecord[] = [];

    for (let idx = 0; idx < pendingRows.length; idx++) {
      const pending = pendingRows[idx];
      const nextRef = paymentId
        ? pendingRows.length > 1
          ? `${paymentId}#${idx + 1}`
          : paymentId
        : orderId;

      const count = await tx.claimPendingPayment({
        id: pending.id,
        nextRef,
        paidAt: now,
        remarks: `${remarksPrefix} (${orderId})`,
      });

      if (count !== 1) {
        continue;
      }

      const payAmt = Number(pending.amount);
      await tx.incrementInvoiceAndSyncStatus({
        invoiceId: pending.invoiceId,
        incrementBy: payAmt,
      });

      const updated = await tx.getSettledPayment(pending.id);
      if (updated) {
        settled.push(updated);
      } else {
        settled.push({
          id: pending.id,
          schoolId: pending.schoolId,
          invoiceId: pending.invoiceId,
          studentId: pending.studentId,
          receiptNumber: pending.receiptNumber,
          amount: pending.amount,
          collectedById: pending.collectedById,
          status: PaymentStatus.SUCCESS,
          transactionRef: nextRef,
          paidAt: now,
          remarks: `${remarksPrefix} (${orderId})`,
          invoiceTitle: pending.invoice.title,
        });
      }
    }

    return settled;
  });
}

/**
 * Source-tagged wrapper for Razorpay WEBHOOK and VERIFY paths.
 * Logs only the order ID, source, and settled row count (never payment IDs, signatures, amounts, or student PII).
 */
export async function settlePaymentsForOrder(params: {
  orderId: string;
  razorpayPaymentId?: string | null;
  source: SettlementSource;
  schoolId?: string;
  invoiceIds?: string[];
  runInTransaction?: <T>(fn: (tx: SettleTransactionClient) => Promise<T>) => Promise<T>;
}): Promise<SettledPaymentRecord[]> {
  const { orderId, razorpayPaymentId, source, schoolId, invoiceIds, runInTransaction } = params;
  if (!orderId) return [];

  const settled = await settlePendingPayments({
    orderId,
    paymentId: razorpayPaymentId,
    schoolId,
    invoiceIds,
    remarksPrefix: source === "WEBHOOK" ? "Settled via Razorpay Webhook" : "Razorpay Verified",
    runInTransaction,
  });

  logInfo({
    event: "razorpay_order_settlement",
    schoolId: schoolId ?? null,
    meta: {
      orderId,
      source,
      settledCount: settled.length,
    },
  });

  return settled;
}
