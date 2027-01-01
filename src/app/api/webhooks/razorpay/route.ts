import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";
import { settlePaymentsForOrder } from "@/lib/payments/settle";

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
        const settledRows = await settlePaymentsForOrder({
          orderId,
          razorpayPaymentId: paymentId,
          source: "WEBHOOK",
        });

        if (settledRows.length > 0) {
          const first = settledRows[0];
          const totalSettled = settledRows.reduce((s, r) => s + Number(r.amount), 0);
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
                source: "WEBHOOK",
                invoiceCount: settledRows.length,
              },
            });
          }

          try {
            const stu = await prisma.studentProfile.findFirst({
              where: { id: first.studentId, schoolId: first.schoolId },
              include: {
                school: { select: { name: true } },
                parents: {
                  include: { parent: { include: { user: { select: { email: true } } } } },
                  take: 1,
                },
              },
            });
            const parentEmail = stu?.parents[0]?.parent.user.email;
            if (stu && parentEmail) {
              void sendFeeReceiptEmail({
                parentEmail,
                studentName: `${stu.firstName} ${stu.lastName}`,
                schoolName: stu.school.name,
                receiptNumber: settledRows.map((s) => s.receiptNumber).join(", "),
                amount: totalSettled,
                title:
                  settledRows.length > 1
                    ? `${settledRows.length} Monthly Fee Bills`
                    : first.invoiceTitle,
                paymentMethod: "RAZORPAY",
              });
            }
          } catch (mailErr) {
            console.error(
              "Non-blocking Razorpay webhook receipt mail error:",
              mailErr instanceof Error ? mailErr.message : "unknown"
            );
          }
        }
      }
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error(
      "Razorpay webhook error:",
      err instanceof Error ? err.message : "unknown"
    );
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
