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
    const normalizedRef = referenceNumber ? String(referenceNumber).trim().toUpperCase() : "";

    if (method === PaymentMethod.UPI) {
      if (!normalizedRef || normalizedRef.length < 6) {
        return NextResponse.json(
          { error: "UPI payment ke liye valid UTR / Transaction Number (min 6 characters) zaroori hai." },
          { status: 400 }
        );
      }
      const dup = await prisma.feePayment.findFirst({
        where: {
          schoolId,
          status: PaymentStatus.SUCCESS,
          transactionRef: { equals: normalizedRef, mode: "insensitive" },
        },
        include: { student: { select: { firstName: true, lastName: true } } },
      });
      if (dup) {
        return NextResponse.json(
          {
            error: `Security Alert: Duplicate UTR "${normalizedRef}" pehle se Receipt #${dup.receiptNumber} (${dup.student.firstName} ${dup.student.lastName}) mein use ho chuka hai.`,
          },
          { status: 409 }
        );
      }
    }

    const receiptNumber = `CTR-${Date.now().toString().slice(-6)}`;
    const newPaid = Number(invoice.paidAmount) + payAmt;
    const total = Number(invoice.totalAmount);

    const payment = await prisma.$transaction(async (tx) => {
      if (method === PaymentMethod.UPI && normalizedRef) {
        const dupTx = await tx.feePayment.findFirst({
          where: {
            schoolId,
            status: PaymentStatus.SUCCESS,
            transactionRef: { equals: normalizedRef, mode: "insensitive" },
          },
        });
        if (dupTx) throw new Error(`DUPLICATE_UTR:${dupTx.receiptNumber}`);
      }
      const p = await tx.feePayment.create({
        data: {
          schoolId,
          invoiceId: invoice.id,
          studentId: invoice.studentId,
          receiptNumber,
          amount: payAmt,
          paymentMethod: method,
          status: PaymentStatus.SUCCESS,
          transactionRef: normalizedRef || null,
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
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("DUPLICATE_UTR:")) {
      return NextResponse.json(
        { error: `Security Alert: Duplicate UTR already used on ${err.message.split(":")[1]}.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Counter payment failed" }, { status: 400 });
  }
}
