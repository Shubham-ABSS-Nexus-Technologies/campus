import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { InvoiceStatus, PaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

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
        const pendingRows = await prisma.feePayment.findMany({
          where: { transactionRef: orderId, status: PaymentStatus.PENDING },
          include: { invoice: true },
        });
        if (pendingRows.length > 0) {
          await prisma.$transaction(async (tx) => {
            for (let idx = 0; idx < pendingRows.length; idx++) {
              const pending = pendingRows[idx];
              const newPaid = Number(pending.invoice.paidAmount) + Number(pending.amount);
              const total = Number(pending.invoice.totalAmount);
              await tx.feePayment.update({
                where: { id: pending.id },
                data: {
                  status: PaymentStatus.SUCCESS,
                  transactionRef:
                    pendingRows.length > 1 && paymentId
                      ? `${paymentId}#${idx + 1}`
                      : paymentId ?? orderId,
                  paidAt: new Date(),
                  remarks: `Settled via Razorpay Webhook (${orderId})`,
                },
              });
              await tx.feeInvoice.update({
                where: { id: pending.invoiceId },
                data: {
                  paidAmount: newPaid,
                  status: newPaid >= total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL,
                },
              });
            }
          });

          const first = pendingRows[0];
          const totalSettled = pendingRows.reduce((s, r) => s + Number(r.amount), 0);
          let auditUserId = first.collectedById;
          if (!auditUserId) {
            const adminUser = await prisma.user.findFirst({
              where: { schoolId: first.schoolId, role: "SCHOOL_ADMIN", isActive: true },
              select: { id: true },
            });
            auditUserId = adminUser?.id ?? null;
          }
          if (auditUserId) {
            await recordAuditLog({
              schoolId: first.schoolId,
              userId: auditUserId,
              action: "CREATE",
              entityType: "FEE_PAYMENT_RAZORPAY_WEBHOOK",
              entityId: first.id,
              newData: {
                orderId,
                paymentId: paymentId ?? null,
                invoiceCount: pendingRows.length,
                totalSettled,
              },
            });
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("Razorpay webhook error:", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
