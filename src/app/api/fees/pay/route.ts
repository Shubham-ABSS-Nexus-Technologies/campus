import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

const paySchema = z.object({
  invoiceId: z.string().min(1).optional(),
  invoiceIds: z.array(z.string().min(1)).optional(),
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
        {
          error:
            "Forbidden: Only authorized Fee Desk / Accountant staff can record counter payments. Students & Parents must use verified online checkout.",
        },
        { status: 403 }
      );
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = paySchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const targetIds = d.invoiceIds && d.invoiceIds.length > 0 ? d.invoiceIds : d.invoiceId ? [d.invoiceId] : [];
    if (targetIds.length === 0) {
      return NextResponse.json({ error: "invoiceId or invoiceIds is required." }, { status: 400 });
    }

    // Strict UPI UTR Validation
    const normalizedRef = d.transactionRef?.trim().toUpperCase();
    if (d.paymentMethod === PaymentMethod.UPI) {
      if (!normalizedRef || normalizedRef.length < 6) {
        return NextResponse.json(
          { error: "UPI payment ke liye valid UTR / Transaction Number (minimum 6 characters) darj karna zaroori hai." },
          { status: 400 }
        );
      }
    }

    // Strict Anti-Duplicate UTR / Transaction Ref check across all students in this school
    if (normalizedRef && (d.paymentMethod === PaymentMethod.UPI || d.paymentMethod === PaymentMethod.NET_BANKING || d.paymentMethod === PaymentMethod.CARD)) {
      const duplicate = await prisma.feePayment.findFirst({
        where: {
          schoolId,
          status: PaymentStatus.SUCCESS,
          transactionRef: { equals: normalizedRef, mode: "insensitive" },
        },
        include: { student: { select: { firstName: true, lastName: true, admissionNumber: true } } },
      });
      if (duplicate) {
        return NextResponse.json(
          {
            error: `Security Alert: Duplicate UTR/Ref "${normalizedRef}"! Ye UTR pehle se Receipt #${duplicate.receiptNumber} (${duplicate.student.firstName} ${duplicate.student.lastName}, Adm #${duplicate.student.admissionNumber}) mein use ho chuka hai.`,
          },
          { status: 409 }
        );
      }
    }

    const invoices = await prisma.feeInvoice.findMany({
      where: { id: { in: targetIds }, schoolId },
      orderBy: { dueDate: "asc" },
    });
    if (invoices.length === 0) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    let remainingBudget = d.amount;
    const baseSeq = await prisma.feePayment.count({ where: { schoolId } });

    const createdPayments = await prisma.$transaction(async (tx) => {
      // Re-verify inside transaction against race conditions
      if (normalizedRef && d.paymentMethod === PaymentMethod.UPI) {
        const dupTx = await tx.feePayment.findFirst({
          where: {
            schoolId,
            status: PaymentStatus.SUCCESS,
            transactionRef: { equals: normalizedRef, mode: "insensitive" },
          },
        });
        if (dupTx) {
          throw new Error(`DUPLICATE_UTR:${dupTx.receiptNumber}`);
        }
      }

      const results = [];
      let seqOffset = 0;

      for (const inv of invoices) {
        if (remainingBudget <= 0) break;
        const total = Number(inv.totalAmount);
        const alreadyPaid = Number(inv.paidAmount);
        const balance = Math.max(total - alreadyPaid, 0);
        if (balance <= 0 && invoices.length > 1) continue;

        const payAmt =
          invoices.length === 1
            ? Math.min(remainingBudget, balance > 0 ? balance : remainingBudget)
            : Math.min(remainingBudget, balance);

        if (payAmt <= 0) continue;

        seqOffset++;
        const receiptNumber = `RCPT-${new Date().getFullYear()}-${String(baseSeq + seqOffset).padStart(5, "0")}`;
        const newPaidAmount = alreadyPaid + payAmt;
        const newStatus = newPaidAmount >= total ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL;

        const created = await tx.feePayment.create({
          data: {
            schoolId,
            invoiceId: inv.id,
            studentId: inv.studentId,
            receiptNumber,
            amount: payAmt,
            paymentMethod: d.paymentMethod,
            transactionRef:
              normalizedRef ??
              (d.paymentMethod === "CARD" ? `TXN-${Date.now().toString().slice(-8)}` : undefined),
            chequeNumber: d.chequeNumber?.trim() || undefined,
            chequeBank: d.chequeBank?.trim() || undefined,
            status: PaymentStatus.SUCCESS,
            collectedById: session.userId,
            remarks: d.remarks,
          },
        });

        await tx.feeInvoice.update({
          where: { id: inv.id },
          data: {
            paidAmount: newPaidAmount,
            status: newStatus,
          },
        });

        remainingBudget = Math.round((remainingBudget - payAmt) * 100) / 100;
        results.push(created);
      }

      return results;
    });

    if (createdPayments.length === 0) {
      return NextResponse.json({ error: "No payable balance found on selected invoice(s)." }, { status: 400 });
    }

    const primaryPayment = createdPayments[0];
    const totalPaid = createdPayments.reduce((s, p) => s + Number(p.amount), 0);

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_PAYMENT",
      entityId: primaryPayment.id,
      newData: {
        receiptNumbers: createdPayments.map((p) => p.receiptNumber),
        totalPaid,
        method: d.paymentMethod,
        transactionRef: normalizedRef ?? null,
        invoiceIds: targetIds,
      },
    });

    // Non-blocking fee receipt notification
    try {
      const firstInv = invoices[0];
      const stu = await prisma.studentProfile.findFirst({
        where: { id: firstInv.studentId, schoolId },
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
          receiptNumber: primaryPayment.receiptNumber,
          amount: totalPaid,
          title: invoices.length > 1 ? `Combined Payment (${invoices.length} Bills)` : firstInv.title,
          paymentMethod: d.paymentMethod,
        });
      }
      if (stu && pUser?.phone) {
        void sendWhatsAppMessage({
          toPhone: pUser.phone,
          templateName: "fee_receipt",
          bodyText: `${stu.school.name}: Fee payment of INR ${totalPaid} received for ${stu.firstName} ${stu.lastName}. Receipt: ${primaryPayment.receiptNumber}`,
          schoolWhatsappEnabled: stu.school.whatsappEnabled,
        });
      }
    } catch (mailErr) {
      console.error("Non-blocking receipt mail error:", mailErr);
    }

    return NextResponse.json(
      {
        payment: primaryPayment,
        payments: createdPayments,
        totalPaid,
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message.startsWith("DUPLICATE_UTR:")) {
      return NextResponse.json(
        { error: `Security Alert: Duplicate UTR already used on ${err.message.split(":")[1]}.` },
        { status: 409 }
      );
    }
    console.error("Fee payment error:", err);
    return NextResponse.json({ error: "Payment failed" }, { status: 500 });
  }
}
