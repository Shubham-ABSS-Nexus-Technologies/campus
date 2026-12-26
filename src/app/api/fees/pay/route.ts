import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

const paySchema = z.object({
  invoiceId: z.string().min(1),
  amount: z.coerce.number().positive(),
  paymentMethod: z.nativeEnum(PaymentMethod),
  transactionRef: z.string().optional(),
  chequeNumber: z.string().optional(),
  chequeBank: z.string().optional(),
  remarks: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json(
        { error: "Forbidden: Only authorized Fee Desk / Accountant staff can record counter payments. Students & Parents must use verified online checkout." },
        { status: 403 }
      );
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = paySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const invoice = await prisma.feeInvoice.findFirst({
      where: { id: d.invoiceId, schoolId },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const total = Number(invoice.totalAmount);
    const alreadyPaid = Number(invoice.paidAmount);
    const balance = Math.max(total - alreadyPaid, 0);
    const payAmt = Math.min(d.amount, balance > 0 ? balance : d.amount);

    const paymentCount = await prisma.feePayment.count({ where: { schoolId } });
    const receiptNumber = `RCPT-${new Date().getFullYear()}-${String(paymentCount + 1).padStart(5, "0")}`;

    const newPaidAmount = alreadyPaid + payAmt;
    const newStatus =
      newPaidAmount >= total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;

    const payment = await prisma.$transaction(async (tx) => {
      const created = await tx.feePayment.create({
        data: {
          schoolId,
          invoiceId: invoice.id,
          studentId: invoice.studentId,
          receiptNumber,
          amount: payAmt,
          paymentMethod: d.paymentMethod,
          transactionRef:
            d.transactionRef ??
            (d.paymentMethod === "UPI" || d.paymentMethod === "CARD"
              ? `TXN-${Date.now().toString().slice(-8)}`
              : undefined),
          chequeNumber: d.chequeNumber,
          chequeBank: d.chequeBank,
          status: PaymentStatus.SUCCESS,
          collectedById: session.role === Role.ACCOUNTANT || session.role === Role.SCHOOL_ADMIN ? session.userId : null,
          remarks: d.remarks,
        },
      });

      await tx.feeInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaidAmount,
          status: newStatus,
        },
      });

      return created;
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_PAYMENT",
      entityId: payment.id,
      newData: {
        receiptNumber,
        amount: payAmt,
        method: d.paymentMethod,
        invoiceId: invoice.id,
      },
    });

    // Non-blocking fee receipt confirmation email
    try {
      const stu = await prisma.studentProfile.findFirst({
        where: { id: invoice.studentId, schoolId },
        include: {
          school: { select: { name: true, whatsappEnabled: true } },
          parents: {
            include: { parent: { include: { user: { select: { email: true, phone: true } } } } },
            take: 1,
          },
        },
      });
      const pUser = stu?.parents[0]?.parent.user;
      if (stu && pUser?.email) {
        void sendFeeReceiptEmail({
          parentEmail: pUser.email,
          studentName: `${stu.firstName} ${stu.lastName}`,
          schoolName: stu.school.name,
          receiptNumber,
          amount: payAmt,
          title: invoice.title,
          paymentMethod: d.paymentMethod,
        });
      }
      if (stu && pUser?.phone) {
        void sendWhatsAppMessage({
          toPhone: pUser.phone,
          templateName: "fee_receipt",
          bodyText: `${stu.school.name}: Fee payment of INR ${payAmt} received for ${stu.firstName} ${stu.lastName}. Receipt: ${receiptNumber}`,
          schoolWhatsappEnabled: stu.school.whatsappEnabled,
        });
      }
    } catch (mailErr) {
      console.error("Non-blocking receipt mail error:", mailErr);
    }

    return NextResponse.json({ payment }, { status: 201 });
  } catch (err) {
    console.error("Fee payment error:", err);
    return NextResponse.json({ error: "Payment failed" }, { status: 500 });
  }
}
