import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { sendFeeReceiptEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { invoiceId, amount, paymentMode, referenceNumber } = await req.json();

    const invoice = await prisma.feeInvoice.findFirst({
      where: { id: String(invoiceId), schoolId },
      include: {
        school: { select: { name: true } },
        student: {
          include: {
            user: { select: { email: true } },
            parents: { include: { parent: { include: { user: { select: { email: true } } } } } },
          },
        },
      },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
    }

    const payAmt = Number(amount);
    if (!Number.isFinite(payAmt) || payAmt <= 0) {
      return NextResponse.json({ error: "Valid payment amount required." }, { status: 400 });
    }

    const methodMap: Record<string, PaymentMethod> = {
      CASH: PaymentMethod.CASH,
      CHEQUE: PaymentMethod.CHEQUE,
      UPI_COUNTER: PaymentMethod.UPI,
    };
    const method = methodMap[String(paymentMode)] ?? PaymentMethod.CASH;
    const receiptNumber = `CTR-${Date.now().toString().slice(-6)}`;
    const newPaid = Number(invoice.paidAmount) + payAmt;
    const total = Number(invoice.totalAmount);

    const payment = await prisma.$transaction(async (tx) => {
      const p = await tx.feePayment.create({
        data: {
          schoolId,
          invoiceId: invoice.id,
          studentId: invoice.studentId,
          receiptNumber,
          amount: payAmt,
          paymentMethod: method,
          status: PaymentStatus.SUCCESS,
          transactionRef: referenceNumber ? String(referenceNumber).trim() : null,
          collectedById: session.userId,
          remarks: `Counter Payment (${paymentMode})`,
        },
      });
      await tx.feeInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaid,
          status: newPaid >= total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL,
        },
      });
      return p;
    });

    const recipient = invoice.student.parents[0]?.parent?.user?.email ?? invoice.student.user?.email;
    if (recipient) {
      void sendFeeReceiptEmail({
        parentEmail: recipient,
        studentName: `${invoice.student.firstName} ${invoice.student.lastName}`,
        schoolName: invoice.school.name,
        receiptNumber,
        amount: payAmt,
        title: invoice.title,
        paymentMethod: method,
      });
    }

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "COUNTER_FEE_COLLECTED",
      entityId: payment.id,
      newData: { receiptNumber, amount: payAmt, paymentMode },
    });

    return NextResponse.json({ payment }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Counter payment failed" }, { status: 400 });
  }
}
