import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { InvoiceStatus, PaymentStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ONLINE_PAYMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { invoiceId, invoiceIds, razorpay_order_id, razorpay_payment_id, razorpay_signature } =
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

    const targetIds: string[] = Array.isArray(invoiceIds)
      ? invoiceIds.map(String).filter(Boolean)
      : invoiceId
      ? [String(invoiceId)]
      : [];

    const pendingList = await prisma.feePayment.findMany({
      where: {
        schoolId,
        transactionRef: razorpay_order_id,
        ...(targetIds.length > 0 ? { invoiceId: { in: targetIds } } : {}),
      },
      include: {
        invoice: {
          include: {
            student: {
              select: {
                userId: true,
                parents: { select: { parent: { select: { userId: true } } } },
              },
            },
          },
        },
      },
    });
    if (pendingList.length === 0) {
      return NextResponse.json({ error: "Payment intent not found" }, { status: 404 });
    }

    if (session.role === Role.STUDENT) {
      const ownsAll = pendingList.every((p) => p.invoice.student.userId === session.userId);
      if (!ownsAll) {
        return NextResponse.json({ error: "Forbidden: Not your fee invoice." }, { status: 403 });
      }
    } else if (session.role === Role.PARENT) {
      const ownsAll = pendingList.every((p) =>
        p.invoice.student.parents.some((rel) => rel.parent.userId === session.userId)
      );
      if (!ownsAll) {
        return NextResponse.json({ error: "Forbidden: Student is not linked to your parent account." }, { status: 403 });
      }
    }

    const unsettled = pendingList.filter((p) => p.status !== PaymentStatus.SUCCESS);
    if (unsettled.length === 0) {
      return NextResponse.json({ payment: pendingList[0], payments: pendingList, alreadySettled: true });
    }

    const settledList = await prisma.$transaction(async (tx) => {
      const results = [];
      for (let idx = 0; idx < unsettled.length; idx++) {
        const pending = unsettled[idx];
        const payAmt = Number(pending.amount);
        const newPaid = Number(pending.invoice.paidAmount) + payAmt;
        const total = Number(pending.invoice.totalAmount);

        const updatedPay = await tx.feePayment.update({
          where: { id: pending.id },
          data: {
            status: PaymentStatus.SUCCESS,
            transactionRef: unsettled.length > 1 ? `${razorpay_payment_id}#${idx + 1}` : razorpay_payment_id,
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
        results.push(updatedPay);
      }
      return results;
    });

    const totalPaid = settledList.reduce((s, p) => s + Number(p.amount), 0);

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_PAYMENT_RAZORPAY",
      entityId: settledList[0].id,
      newData: {
        receiptNumbers: settledList.map((s) => s.receiptNumber),
        amount: totalPaid,
        razorpay_payment_id,
      },
    });

    try {
      const first = unsettled[0];
      const stu = await prisma.studentProfile.findFirst({
        where: { id: first.studentId, schoolId },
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
          receiptNumber: settledList.map((s) => s.receiptNumber).join(", "),
          amount: totalPaid,
          title: settledList.length > 1 ? `${settledList.length} Monthly Fee Bills` : first.invoice.title,
          paymentMethod: "RAZORPAY",
        });
      }
    } catch (mailErr) {
      console.error("Non-blocking Razorpay receipt mail error:", mailErr);
    }

    return NextResponse.json({ payment: settledList[0], payments: settledList });
  } catch (err) {
    console.error("Razorpay verify error:", err);
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
