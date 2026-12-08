import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { InvoiceStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") ?? "";
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    if (!webhookSecret) {
      return NextResponse.json({ error: "Webhook secret not configured" }, { status: 400 });
    }

    const expected = crypto
      .createHmac("sha256", webhookSecret)
      .update(rawBody)
      .digest("hex");

    const valid =
      expected.length === signature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));

    if (!valid) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const event = JSON.parse(rawBody);
    if (event.event === "payment.captured" || event.event === "order.paid") {
      const entity = event.payload?.payment?.entity;
      const orderId: string | undefined = entity?.order_id;
      const paymentId: string | undefined = entity?.id;

      if (orderId) {
        const pending = await prisma.feePayment.findFirst({
          where: { transactionRef: orderId },
          include: { invoice: true },
        });
        if (pending && pending.status === PaymentStatus.PENDING) {
          const newPaid = Number(pending.invoice.paidAmount) + Number(pending.amount);
          const total = Number(pending.invoice.totalAmount);
          await prisma.$transaction([
            prisma.feePayment.update({
              where: { id: pending.id },
              data: {
                status: PaymentStatus.SUCCESS,
                transactionRef: paymentId ?? orderId,
                paidAt: new Date(),
                remarks: "Settled via Razorpay Webhook",
              },
            }),
            prisma.feeInvoice.update({
              where: { id: pending.invoiceId },
              data: {
                paidAmount: newPaid,
                status: newPaid >= total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL,
              },
            }),
          ]);
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
