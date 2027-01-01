import { InvoiceStatus, PaymentStatus } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock } from "./helpers/prisma-mock";

const { prismaMock } = vi.hoisted(() => {
  return { prismaMock: null as unknown as ReturnType<typeof createPrismaMock> };
});

vi.mock("@/lib/prisma", async () => {
  const { createPrismaMock: makeMock } = await import("./helpers/prisma-mock");
  const instance = makeMock();
  return {
    prisma: instance,
    assertTenantId: (id: string | null | undefined) => {
      if (!id) throw new Error("TENANT_REQUIRED");
      return id;
    },
    __mockInstance: instance,
  };
});

import * as prismaModule from "@/lib/prisma";
import { settlePaymentsForOrder } from "@/lib/payments/settle";

void prismaMock;

function getDb() {
  return (prismaModule as unknown as { __mockInstance: ReturnType<typeof createPrismaMock> })
    .__mockInstance;
}

describe("settlePaymentsForOrder", () => {
  beforeEach(() => {
    const db = getDb();
    vi.clearAllMocks();
    db.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: unknown) => Promise<unknown>)(db);
      }
      return Promise.all(arg as Promise<unknown>[]);
    });
  });

  it("settles a PENDING row once, atomically increments invoice paidAmount, and marks invoice PAID", async () => {
    const db = getDb();
    db.feePayment.findMany.mockResolvedValue([
      {
        id: "pay_1",
        schoolId: "sch_1",
        invoiceId: "inv_1",
        studentId: "stu_1",
        receiptNumber: "RCP-101",
        amount: 5000,
        collectedById: null,
        status: PaymentStatus.PENDING,
        transactionRef: "ord_123",
        invoice: { title: "Term 1" },
      },
    ]);
    db.feePayment.updateMany.mockResolvedValue({ count: 1 });
    db.feeInvoice.update
      .mockResolvedValueOnce({ paidAmount: 5000, totalAmount: 5000 })
      .mockResolvedValueOnce({ status: InvoiceStatus.PAID });
    db.feePayment.findUnique.mockResolvedValue({
      id: "pay_1",
      schoolId: "sch_1",
      invoiceId: "inv_1",
      studentId: "stu_1",
      receiptNumber: "RCP-101",
      amount: 5000,
      collectedById: null,
      status: PaymentStatus.SUCCESS,
      transactionRef: "rzp_pay_1",
      paidAt: new Date(),
      remarks: "Razorpay Verified (ord_123)",
      invoice: { title: "Term 1" },
    });

    const settled = await settlePaymentsForOrder({
      orderId: "ord_123",
      razorpayPaymentId: "rzp_pay_1",
      source: "VERIFY",
    });

    expect(settled).toHaveLength(1);
    expect(settled[0].id).toBe("pay_1");
    expect(db.feePayment.updateMany).toHaveBeenCalledTimes(1);
    expect(db.feePayment.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "pay_1", status: PaymentStatus.PENDING },
      })
    );
    expect(db.feeInvoice.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        where: { id: "inv_1" },
        data: { paidAmount: { increment: 5000 } },
      })
    );
    expect(db.feeInvoice.update).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        where: { id: "inv_1" },
        data: { status: InvoiceStatus.PAID },
      })
    );
  });

  it("skips already-SUCCESS orders when no PENDING rows are returned", async () => {
    const db = getDb();
    db.feePayment.findMany.mockResolvedValue([]);

    const settled = await settlePaymentsForOrder({
      orderId: "ord_already_done",
      razorpayPaymentId: "rzp_pay_2",
      source: "WEBHOOK",
    });

    expect(settled).toEqual([]);
    expect(db.feePayment.updateMany).not.toHaveBeenCalled();
    expect(db.feeInvoice.update).not.toHaveBeenCalled();
  });

  it("does not change invoice paidAmount when conditional updateMany returns count 0 (lost race)", async () => {
    const db = getDb();
    db.feePayment.findMany.mockResolvedValue([
      {
        id: "pay_race",
        schoolId: "sch_1",
        invoiceId: "inv_race",
        studentId: "stu_1",
        receiptNumber: "RCP-202",
        amount: 3000,
        collectedById: null,
        status: PaymentStatus.PENDING,
        transactionRef: "ord_race",
        invoice: { title: "Term 2" },
      },
    ]);
    db.feePayment.updateMany.mockResolvedValue({ count: 0 });

    const settled = await settlePaymentsForOrder({
      orderId: "ord_race",
      razorpayPaymentId: "rzp_pay_race",
      source: "VERIFY",
    });

    expect(settled).toEqual([]);
    expect(db.feePayment.updateMany).toHaveBeenCalledTimes(1);
    expect(db.feeInvoice.update).not.toHaveBeenCalled();
  });
});
