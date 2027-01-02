import type { Prisma, PrismaClient } from "@prisma/client";

type InvoiceDbClient = Pick<PrismaClient, "feeInvoice"> | Prisma.TransactionClient;

export const MAX_INVOICE_NUMBER_ATTEMPTS = 5;

export class InvoiceNumberConflictError extends Error {
  readonly status = 500;

  constructor(
    message = "Unable to allocate a unique invoice number after multiple attempts. Please try again."
  ) {
    super(message);
    this.name = "InvoiceNumberConflictError";
  }
}

export function isInvoiceNumberUniqueError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { code?: unknown; meta?: { target?: unknown } };
  if (e.code !== "P2002") return false;

  const target = e.meta?.target;
  if (Array.isArray(target)) {
    return target.some(
      (t) => String(t).includes("invoice_number") || String(t).includes("invoiceNumber")
    );
  }
  if (typeof target === "string") {
    return target.includes("invoice_number") || target.includes("invoiceNumber");
  }
  return true;
}

export function formatInvoiceNumber(
  seq: number,
  year = new Date().getFullYear(),
  prefix = "INV"
): string {
  return `${prefix}-${year}-${String(seq).padStart(5, "0")}`;
}

export async function nextInvoiceSequence(
  tx: InvoiceDbClient,
  schoolId: string,
  year = new Date().getFullYear(),
  prefix = "INV"
): Promise<number> {
  const yearPrefix = `${prefix}-${year}-`;
  const [latestInv, count] = await Promise.all([
    tx.feeInvoice.findFirst({
      where: { schoolId, invoiceNumber: { startsWith: yearPrefix } },
      orderBy: { invoiceNumber: "desc" },
      select: { invoiceNumber: true },
    }),
    tx.feeInvoice.count({ where: { schoolId } }),
  ]);

  const latestSeqStr = latestInv?.invoiceNumber.replace(yearPrefix, "");
  const latestSeqNum =
    latestSeqStr && /^\d+$/.test(latestSeqStr) ? parseInt(latestSeqStr, 10) : 0;

  return Math.max(latestSeqNum, count) + 1;
}

export async function nextInvoiceNumber(
  tx: InvoiceDbClient,
  schoolId: string,
  year = new Date().getFullYear(),
  prefix = "INV",
  minNextSeq = 1
): Promise<string> {
  const seq = Math.max(await nextInvoiceSequence(tx, schoolId, year, prefix), minNextSeq);
  return formatInvoiceNumber(seq, year, prefix);
}

export async function withInvoiceNumberRetry<T>(
  runAttempt: (ctx: {
    attempt: number;
    minNextSeq: number;
    markUsedSeq: (seq: number) => void;
  }) => Promise<T>,
  maxAttempts = MAX_INVOICE_NUMBER_ATTEMPTS
): Promise<T> {
  let minNextSeq = 1;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let lastAttemptedSeq = 0;
    try {
      return await runAttempt({
        attempt,
        minNextSeq,
        markUsedSeq: (seq: number) => {
          lastAttemptedSeq = seq;
        },
      });
    } catch (err) {
      if (!isInvoiceNumberUniqueError(err)) {
        throw err;
      }
      minNextSeq = lastAttemptedSeq > 0 ? Math.max(minNextSeq, lastAttemptedSeq + 1) : minNextSeq + 1;
      if (attempt === maxAttempts - 1) {
        throw new InvoiceNumberConflictError();
      }
    }
  }

  throw new InvoiceNumberConflictError();
}

export async function runTransactionWithInvoiceNumber<T>(
  db: Pick<PrismaClient, "$transaction">,
  schoolId: string,
  fn: (tx: Prisma.TransactionClient, invoiceNumber: string) => Promise<T>,
  options?: { year?: number; prefix?: string; maxAttempts?: number }
): Promise<T> {
  const year = options?.year ?? new Date().getFullYear();
  const prefix = options?.prefix ?? "INV";

  return withInvoiceNumberRetry(
    ({ minNextSeq, markUsedSeq }) =>
      db.$transaction(async (tx) => {
        const seq = Math.max(await nextInvoiceSequence(tx, schoolId, year, prefix), minNextSeq);
        markUsedSeq(seq);
        const invoiceNumber = formatInvoiceNumber(seq, year, prefix);
        return fn(tx, invoiceNumber);
      }),
    options?.maxAttempts ?? MAX_INVOICE_NUMBER_ATTEMPTS
  );
}
