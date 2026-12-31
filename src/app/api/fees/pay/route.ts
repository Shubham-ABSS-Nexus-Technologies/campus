import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { verifyPassword } from "@/lib/password";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { logError, observeApi } from "@/lib/logger";
import { withIdempotency } from "@/lib/idempotency";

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

const reverseSchema = z.object({
  paymentId: z.string().min(1),
  action: z.enum(["REVERSE", "CHEQUE_BOUNCE"]),
  reason: z.string().trim().min(5).max(300),
  confirmText: z.string().trim(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/fees/pay", method: "POST" }, async () => {
    try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
      allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "FEES");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const rawBody = await req.text();
    return withIdempotency(
      req,
      { scope: `POST:/api/fees/pay:${schoolId}:${session.userId}`, rawBody },
      async () => {
        let jsonBody: unknown = {};
        try {
          jsonBody = rawBody ? JSON.parse(rawBody) : {};
        } catch {
          return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
        }
        const parsed = paySchema.safeParse(jsonBody);
        if (!parsed.success) {
          return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
        }

        const d = parsed.data;
        const targetIds = d.invoiceIds && d.invoiceIds.length > 0 ? d.invoiceIds : d.invoiceId ? [d.invoiceId] : [];
        if (targetIds.length === 0) {
          return NextResponse.json({ error: "invoiceId or invoiceIds is required." }, { status: 400 });
        }

    // Strict UPI UTR & Cheque Validation
    const normalizedRef = d.transactionRef?.trim().toUpperCase();
    const normalizedChequeNo = d.chequeNumber?.trim().toUpperCase();
    const normalizedChequeBank = d.chequeBank?.trim();

    if (d.paymentMethod === PaymentMethod.UPI) {
      if (!normalizedRef || normalizedRef.length < 6) {
        return NextResponse.json(
          { error: "UPI payment ke liye valid UTR / Transaction Number (minimum 6 characters) darj karna zaroori hai." },
          { status: 400 }
        );
      }
    }

    if (d.paymentMethod === PaymentMethod.CHEQUE) {
      if (!normalizedChequeNo || normalizedChequeNo.length < 4 || !normalizedChequeBank || normalizedChequeBank.length < 2) {
        return NextResponse.json(
          { error: "Cheque payment ke liye Cheque Number (min 4 chars) aur Bank Name darj karna zaroori hai." },
          { status: 400 }
        );
      }
      const dupCheque = await prisma.feePayment.findFirst({
        where: {
          schoolId,
          status: PaymentStatus.SUCCESS,
          paymentMethod: PaymentMethod.CHEQUE,
          chequeNumber: { equals: normalizedChequeNo, mode: "insensitive" },
        },
        include: { student: { select: { firstName: true, lastName: true, admissionNumber: true } } },
      });
      if (dupCheque) {
        return NextResponse.json(
          {
            error: `Duplicate Cheque Alert: Cheque #${normalizedChequeNo} pehle se Receipt #${dupCheque.receiptNumber} (${dupCheque.student.firstName} ${dupCheque.student.lastName}) me recorded hai.`,
          },
          { status: 409 }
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

    let remainingBudget = Math.round(d.amount * 100) / 100;
    const yearPrefix = `RCPT-${new Date().getFullYear()}-`;

    const createdPayments = await prisma.$transaction(async (tx) => {
      // Re-verify inside transaction against race conditions
      if (normalizedRef && (d.paymentMethod === PaymentMethod.UPI || d.paymentMethod === PaymentMethod.NET_BANKING || d.paymentMethod === PaymentMethod.CARD)) {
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

      const [latestPay, totalPayCount] = await Promise.all([
        tx.feePayment.findFirst({
          where: { schoolId, receiptNumber: { startsWith: yearPrefix } },
          orderBy: { receiptNumber: "desc" },
          select: { receiptNumber: true },
        }),
        tx.feePayment.count({ where: { schoolId } }),
      ]);
      const latestSeqMatch = latestPay?.receiptNumber.replace(yearPrefix, "");
      const latestSeqNum = latestSeqMatch && /^\d+$/.test(latestSeqMatch) ? parseInt(latestSeqMatch, 10) : 0;
      let nextSeq = Math.max(latestSeqNum, totalPayCount);

      const results = [];

      for (const inv of invoices) {
        if (remainingBudget <= 0) break;
        if (inv.status === InvoiceStatus.PAID || inv.status === InvoiceStatus.WAIVED) continue;
        const total = Number(inv.totalAmount);
        const alreadyPaid = Number(inv.paidAmount);
        const balance = Math.max(Math.round((total - alreadyPaid) * 100) / 100, 0);
        if (balance <= 0) continue;

        const payAmt = Math.min(remainingBudget, balance);
        if (payAmt <= 0) continue;

        nextSeq++;
        const receiptNumber = `${yearPrefix}${String(nextSeq).padStart(5, "0")}`;
        const newPaidAmount = Math.round((alreadyPaid + payAmt) * 100) / 100;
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
            chequeNumber: normalizedChequeNo || undefined,
            chequeBank: normalizedChequeBank || undefined,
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
      }
    );
    } catch (err) {
      if (err instanceof Error && err.message.startsWith("DUPLICATE_UTR:")) {
        return NextResponse.json(
          { error: `Security Alert: Duplicate UTR already used on ${err.message.split(":")[1]}.` },
          { status: 409 }
        );
      }
      logError({
        event: "fee_payment_error",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Payment failed" }, { status: 500 });
    }
  });
}

export async function PATCH(req: NextRequest) {
  return observeApi({ route: "/api/fees/pay", method: "PATCH" }, async () => {
    try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const branchCheck = assertBranchPermission(session, session.schoolId, "fees.collect", {
      allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "FEES");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = reverseSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Valid receipt ID, reason (min 5 chars), confirmation word, and account password are required." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const expectedConfirm = d.action === "CHEQUE_BOUNCE" ? "BOUNCE" : "REVERSE";
    if (d.confirmText.toUpperCase() !== expectedConfirm) {
      return NextResponse.json(
        { error: `Please type "${expectedConfirm}" to authorize this receipt reversal.` },
        { status: 400 }
      );
    }

    const actor = await prisma.user.findUnique({
      where: { id: session.userId },
      select: { id: true, email: true, passwordHash: true, isActive: true },
    });
    if (!actor || !actor.isActive) {
      return NextResponse.json({ error: "Account is inactive." }, { status: 403 });
    }
    if (!(await verifyPassword(d.password, actor.passwordHash))) {
      return NextResponse.json({ error: "Incorrect password. Authorization denied." }, { status: 403 });
    }

    const payment = await prisma.feePayment.findFirst({
      where: { id: d.paymentId, schoolId },
      include: { invoice: true },
    });
    if (!payment) {
      return NextResponse.json({ error: "Payment receipt not found." }, { status: 404 });
    }
    if (payment.status !== PaymentStatus.SUCCESS) {
      return NextResponse.json({ error: "Only active SUCCESS receipts can be reversed." }, { status: 400 });
    }
    if (d.action === "CHEQUE_BOUNCE" && payment.paymentMethod !== PaymentMethod.CHEQUE) {
      return NextResponse.json({ error: "Cheque Bounce can only be marked on CHEQUE payments." }, { status: 400 });
    }

    const nextPaymentStatus =
      d.action === "CHEQUE_BOUNCE" ? PaymentStatus.FAILED : PaymentStatus.REFUNDED;

    const updated = await prisma.$transaction(async (tx) => {
      const updatedPay = await tx.feePayment.update({
        where: { id: payment.id },
        data: {
          status: nextPaymentStatus,
          remarks: `${payment.remarks ? `${payment.remarks} · ` : ""}[${d.action}: ${d.reason}]`,
        },
      });

      const activeAgg = await tx.feePayment.aggregate({
        where: { invoiceId: payment.invoiceId, schoolId, status: PaymentStatus.SUCCESS },
        _sum: { amount: true },
      });
      const newPaid = Math.round(Number(activeAgg._sum.amount ?? 0) * 100) / 100;
      const total = Number(payment.invoice.totalAmount);
      const todayStart = new Date(new Date().toISOString().slice(0, 10));
      const newInvStatus =
        payment.invoice.status === InvoiceStatus.WAIVED
          ? InvoiceStatus.WAIVED
          : newPaid >= total
          ? InvoiceStatus.PAID
          : newPaid > 0
          ? InvoiceStatus.PARTIAL
          : payment.invoice.dueDate < todayStart
          ? InvoiceStatus.OVERDUE
          : InvoiceStatus.PENDING;

      const updatedInv = await tx.feeInvoice.update({
        where: { id: payment.invoiceId },
        data: { paidAmount: newPaid, status: newInvStatus },
      });

      return { updatedPay, updatedInv };
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "OVERRIDE",
      entityType: "FEE_PAYMENT_REVERSED",
      entityId: payment.id,
      previousData: {
        receiptNumber: payment.receiptNumber,
        amount: Number(payment.amount),
        status: payment.status,
      },
      newData: {
        status: nextPaymentStatus,
        invoiceStatus: updated.updatedInv.status,
        invoicePaidAmount: Number(updated.updatedInv.paidAmount),
        authorizedBy: actor.email,
      },
      reason: d.reason,
    });

    return NextResponse.json({
      payment: updated.updatedPay,
      invoice: updated.updatedInv,
    });
    } catch (err) {
      logError({
        event: "fee_reversal_error",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Failed to reverse receipt." }, { status: 500 });
    }
  });
}
