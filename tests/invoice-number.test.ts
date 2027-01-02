import { describe, expect, it } from "vitest";
import type { Prisma, PrismaClient } from "@prisma/client";
import {
  InvoiceNumberConflictError,
  isInvoiceNumberUniqueError,
  nextInvoiceNumber,
  runTransactionWithInvoiceNumber,
  withInvoiceNumberRetry,
} from "@/lib/fee/invoice-number";

interface StoredInvoice {
  id: string;
  schoolId: string;
  invoiceNumber: string;
  studentId: string;
}

function createTransactionalInvoiceStore() {
  const rows: StoredInvoice[] = [];

  function makeTx(staging: StoredInvoice[]) {
    return {
      feeInvoice: {
        findFirst: async ({
          where,
        }: {
          where: { schoolId: string; invoiceNumber?: { startsWith?: string } };
        }) => {
          const prefix = where.invoiceNumber?.startsWith ?? "";
          const matching = rows
            .filter((r) => r.schoolId === where.schoolId && r.invoiceNumber.startsWith(prefix))
            .sort((a, b) => b.invoiceNumber.localeCompare(a.invoiceNumber));
          return matching[0] ? { invoiceNumber: matching[0].invoiceNumber } : null;
        },
        count: async ({ where }: { where: { schoolId: string } }) =>
          rows.filter((r) => r.schoolId === where.schoolId).length,
        create: async ({
          data,
        }: {
          data: { schoolId: string; invoiceNumber: string; studentId: string };
        }) => {
          const conflict =
            rows.some(
              (r) => r.schoolId === data.schoolId && r.invoiceNumber === data.invoiceNumber
            ) ||
            staging.some(
              (r) => r.schoolId === data.schoolId && r.invoiceNumber === data.invoiceNumber
            );
          if (conflict) {
            throw Object.assign(
              new Error("Unique constraint failed on the fields: (`school_id`,`invoice_number`)"),
              { code: "P2002", meta: { target: ["school_id", "invoice_number"] } }
            );
          }
          const created: StoredInvoice = {
            id: `inv_${rows.length + staging.length + 1}`,
            schoolId: data.schoolId,
            invoiceNumber: data.invoiceNumber,
            studentId: data.studentId,
          };
          staging.push(created);
          return created;
        },
      },
    } as unknown as Prisma.TransactionClient;
  }

  const db = {
    $transaction: async <T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> => {
      const staging: StoredInvoice[] = [];
      const tx = makeTx(staging);
      const result = await fn(tx);
      rows.push(...staging);
      return result;
    },
  } as unknown as Pick<PrismaClient, "$transaction">;

  return { db, rows };
}

describe("invoice-number concurrency & fallback retry", () => {
  it("keeps invoice numbers sequential for a single school without concurrency", async () => {
    const { db, rows } = createTransactionalInvoiceStore();
    const year = 2027;

    const first = await runTransactionWithInvoiceNumber(
      db,
      "school_1",
      (tx, invoiceNumber) =>
        tx.feeInvoice.create({
          data: { schoolId: "school_1", invoiceNumber, studentId: "stu_1" } as never,
        }),
      { year }
    );
    const second = await runTransactionWithInvoiceNumber(
      db,
      "school_1",
      (tx, invoiceNumber) =>
        tx.feeInvoice.create({
          data: { schoolId: "school_1", invoiceNumber, studentId: "stu_2" } as never,
        }),
      { year }
    );
    const third = await runTransactionWithInvoiceNumber(
      db,
      "school_1",
      (tx, invoiceNumber) =>
        tx.feeInvoice.create({
          data: { schoolId: "school_1", invoiceNumber, studentId: "stu_3" } as never,
        }),
      { year }
    );

    expect(first.invoiceNumber).toBe("INV-2027-00001");
    expect(second.invoiceNumber).toBe("INV-2027-00002");
    expect(third.invoiceNumber).toBe("INV-2027-00003");
    expect(rows).toHaveLength(3);
  });

  it("retries P2002 when two parallel creates compute the same initial number and saves both with distinct numbers", async () => {
    const { db, rows } = createTransactionalInvoiceStore();
    const year = 2027;
    let firstBarrierDone = 0;
    let releaseSecond!: () => void;
    const secondWaitsForFirstRead = new Promise<void>((resolve) => {
      releaseSecond = resolve;
    });

    const createWithBarrier = (studentId: string, delayCommit: boolean) =>
      withInvoiceNumberRetry(({ attempt, minNextSeq, markUsedSeq }) =>
        db.$transaction(async (tx) => {
          const invoiceNumber = await nextInvoiceNumber(tx, "school_1", year, "INV", minNextSeq);
          const seq = parseInt(invoiceNumber.split("-").pop() ?? "0", 10);
          markUsedSeq(seq);

          // Simulate both concurrent requests reading the same sequence on attempt 0
          if (attempt === 0) {
            firstBarrierDone++;
            if (firstBarrierDone === 2) {
              releaseSecond();
            } else {
              await secondWaitsForFirstRead;
            }
            if (delayCommit) {
              await new Promise((r) => setTimeout(r, 10));
            }
          }

          return tx.feeInvoice.create({
            data: { schoolId: "school_1", invoiceNumber, studentId } as never,
          });
        })
      );

    const [a, b] = await Promise.all([
      createWithBarrier("stu_a", false),
      createWithBarrier("stu_b", true),
    ]);

    expect(new Set([a.invoiceNumber, b.invoiceNumber]).size).toBe(2);
    expect([a.invoiceNumber, b.invoiceNumber].sort()).toEqual([
      "INV-2027-00001",
      "INV-2027-00002",
    ]);
    expect(rows.map((r) => r.invoiceNumber).sort()).toEqual([
      "INV-2027-00001",
      "INV-2027-00002",
    ]);
  });

  it("retries a forced P2002 on the first attempt and succeeds with the next number", async () => {
    const { db, rows } = createTransactionalInvoiceStore();
    const year = 2027;
    let attempts = 0;
    const seenNumbers: string[] = [];

    const inv = await runTransactionWithInvoiceNumber(
      db,
      "school_1",
      async (tx, invoiceNumber) => {
        attempts++;
        seenNumbers.push(invoiceNumber);
        if (attempts === 1) {
          throw Object.assign(new Error("Unique constraint failed on invoice_number"), {
            code: "P2002",
            meta: { target: ["school_id", "invoice_number"] },
          });
        }
        return tx.feeInvoice.create({
          data: { schoolId: "school_1", invoiceNumber, studentId: "stu_retry" } as never,
        });
      },
      { year }
    );

    expect(attempts).toBe(2);
    expect(seenNumbers).toEqual(["INV-2027-00001", "INV-2027-00002"]);
    expect(inv.invoiceNumber).toBe("INV-2027-00002");
    expect(rows).toHaveLength(1);
  });

  it("throws a clear server error after 5 forced P2002 failures and leaves no partial row saved", async () => {
    const { db, rows } = createTransactionalInvoiceStore();
    const year = 2027;
    let attempts = 0;

    await expect(
      runTransactionWithInvoiceNumber(
        db,
        "school_1",
        async (tx, invoiceNumber) => {
          attempts++;
          // Insert a row in staging first, then force a P2002 failure to verify rollback
          await tx.feeInvoice.create({
            data: { schoolId: "school_1", invoiceNumber, studentId: "stu_partial" } as never,
          });
          throw Object.assign(new Error("Unique constraint failed on invoice_number"), {
            code: "P2002",
            meta: { target: ["school_id", "invoice_number"] },
          });
        },
        { year }
      )
    ).rejects.toBeInstanceOf(InvoiceNumberConflictError);

    expect(attempts).toBe(5);
    expect(rows).toHaveLength(0);
    expect(isInvoiceNumberUniqueError({ code: "P2002", meta: { target: ["email"] } })).toBe(false);
    expect(
      isInvoiceNumberUniqueError({ code: "P2002", meta: { target: ["school_id", "invoice_number"] } })
    ).toBe(true);
  });
});
