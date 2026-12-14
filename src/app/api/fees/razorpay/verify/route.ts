import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { InvoiceStatus, PaymentStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { invoiceId, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
      await req.json();

    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) {
      return NextResponse.json({ error: "Razorpay not configured" }, { status: 400 });
    }

    const expectedSig = crypto
      .createHmac("sha256", secret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest("hex");

    const sigValid =
      expectedSig.length === String(razorpay_signature).length &&
      crypto.timingSafeEqual(
        Buffer.from(expectedSig),
        Buffer.from(String(razorpay_signature))
      );

    if (!sigValid) {
      return NextResponse.json({ error: "Invalid payment signature" }, { status: 400 });
    }

    const pending = await prisma.feePayment.findFirst({
      where: { schoolId, invoiceId, transactionRef: razorpay_order_id },
      include: { invoice: true },
    });
    if (!pending) {
      return NextResponse.json({ error: "Payment intent not found" }, { status: 404 });
    }

    if (pending.status === PaymentStatus.SUCCESS) {
      return NextResponse.json({ payment: pending, alreadySettled: true });
    }

    const payAmt = Number(pending.amount);
    const newPaid = Number(pending.invoice.paidAmount) + payAmt;
    const total = Number(pending.invoice.totalAmount);

    const settled = await prisma.$transaction(async (tx) => {
      const updatedPay = await tx.feePayment.update({
        where: { id: pending.id },
        data: {
          status: PaymentStatus.SUCCESS,
          transactionRef: razorpay_payment_id,
          paidAt: new Date(),
          remarks: `Razorpay Verified (${razorpay_order_id})`,
        },
      });
      await tx.feeInvoice.update({
        where: { id: pending.invoiceId },
        data: {
          paidAmount: newPaid,
          status: newPaid >= total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL,
        },
      });
      return updatedPay;
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_PAYMENT_RAZORPAY",
      entityId: settled.id,
      newData: {
        receiptNumber: settled.receiptNumber,
        amount: payAmt,
        razorpay_payment_id,
      },
    });

    try {
      const stu = await prisma.studentProfile.findFirst({
        where: { id: pending.studentId, schoolId },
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
          receiptNumber: settled.receiptNumber,
          amount: payAmt,
          title: pending.invoice.title,
          paymentMethod: "RAZORPAY",
        });
      }
    } catch (mailErr) {
      console.error("Non-blocking Razorpay receipt mail error:", mailErr);
    }

    return NextResponse.json({ payment: settled });
  } catch (err) {
    console.error("Razorpay verify error:", err);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
