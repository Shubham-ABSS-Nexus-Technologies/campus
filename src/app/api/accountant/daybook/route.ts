import { NextRequest, NextResponse } from "next/server";
import { InvoiceStatus, PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { sendFeeReceiptEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { cuidOrIdSchema, parseValidatedJson } from "@/lib/validation";

const daybookPostSchema = z.object({
  invoiceId: cuidOrIdSchema,
  amount: z.coerce.number().finite().positive().max(100_000_000),
  paymentMode: z.enum(["CASH", "CHEQUE", "UPI_COUNTER"]).optional().default("CASH"),
  referenceNumber: z.string().trim().max(200).optional().nullable(),
  chequeBank: z.string().trim().max(200).optional().nullable(),
});

export async function POST(req: NextRequest) {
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
    const parsed = await parseValidatedJson(req, daybookPostSchema);
    if (!parsed.ok) return parsed.response;
    const { invoiceId, amount, paymentMode, referenceNumber, chequeBank } = parsed.data;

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

    if (invoice.status === InvoiceStatus.PAID || invoice.status === InvoiceStatus.WAIVED) {
      return NextResponse.json(
        { error: "This invoice is already PAID or WAIVED and cannot accept further payment." },
        { status: 400 }
      );
    }

    const total = Number(invoice.totalAmount);
    const remainingBalance = Math.max(0, Math.round((total - Number(invoice.paidAmount)) * 100) / 100);
    if (remainingBalance <= 0) {
      return NextResponse.json(
        { error: "No remaining due balance on this invoice." },
        { status: 400 }
      );
    }

    const payAmt = Math.round(Number(amount) * 100) / 100;
    if (!Number.isFinite(payAmt) || payAmt <= 0) {
      return NextResponse.json({ error: "Valid payment amount required." }, { status: 400 });
    }
    if (payAmt > remainingBalance) {
      return NextResponse.json(
        {
          error: `Overpayment blocked: ₹${payAmt.toLocaleString("en-IN")} exceeds the remaining due balance of ₹${remainingBalance.toLocaleString("en-IN")}.`,
        },
        { status: 400 }
      );
    }

    const methodMap: Record<string, PaymentMethod> = {
      CASH: PaymentMethod.CASH,
      CHEQUE: PaymentMethod.CHEQUE,
      UPI_COUNTER: PaymentMethod.UPI,
    };
    const method = methodMap[String(paymentMode)] ?? PaymentMethod.CASH;
    const normalizedRef = referenceNumber ? String(referenceNumber).trim().toUpperCase() : "";
    const normalizedChequeBank = chequeBank ? String(chequeBank).trim() : "";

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

    if (method === PaymentMethod.CHEQUE) {
      if (!normalizedRef || normalizedRef.length < 4 || normalizedChequeBank.length < 2) {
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
          chequeNumber: { equals: normalizedRef, mode: "insensitive" },
        },
        include: { student: { select: { firstName: true, lastName: true } } },
      });
      if (dupCheque) {
        return NextResponse.json(
          {
            error: `Duplicate Cheque Alert: Cheque #${normalizedRef} pehle se Receipt #${dupCheque.receiptNumber} (${dupCheque.student.firstName} ${dupCheque.student.lastName}) mein recorded hai.`,
          },
          { status: 409 }
        );
      }
    }

    const yearPrefix = `CTR-${new Date().getFullYear()}-`;

    const payment = await prisma.$transaction(async (tx) => {
      const freshInv = await tx.feeInvoice.findUnique({
        where: { id: invoice.id },
        select: { status: true, totalAmount: true, paidAmount: true },
      });
      if (!freshInv || freshInv.status === InvoiceStatus.PAID || freshInv.status === InvoiceStatus.WAIVED) {
        throw new Error("INVOICE_SETTLED");
      }
      const freshBalance = Math.max(
        0,
        Math.round((Number(freshInv.totalAmount) - Number(freshInv.paidAmount)) * 100) / 100
      );
      if (payAmt > freshBalance) {
        throw new Error(`OVERPAYMENT:${freshBalance}`);
      }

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

      const [latestCtr, totalCount] = await Promise.all([
        tx.feePayment.findFirst({
          where: { schoolId, receiptNumber: { startsWith: yearPrefix } },
          orderBy: { receiptNumber: "desc" },
          select: { receiptNumber: true },
        }),
        tx.feePayment.count({ where: { schoolId } }),
      ]);
      const latestSeqMatch = latestCtr?.receiptNumber.replace(yearPrefix, "");
      const latestSeqNum = latestSeqMatch && /^\d+$/.test(latestSeqMatch) ? parseInt(latestSeqMatch, 10) : 0;
      const receiptNumber = `${yearPrefix}${String(Math.max(latestSeqNum, totalCount) + 1).padStart(5, "0")}`;

      const newPaid = Math.round((Number(freshInv.paidAmount) + payAmt) * 100) / 100;
      const p = await tx.feePayment.create({
        data: {
          schoolId,
          invoiceId: invoice.id,
          studentId: invoice.studentId,
          receiptNumber,
          amount: payAmt,
          paymentMethod: method,
          status: PaymentStatus.SUCCESS,
          transactionRef: method === PaymentMethod.UPI ? normalizedRef || null : null,
          chequeNumber: method === PaymentMethod.CHEQUE ? normalizedRef || null : null,
          chequeBank: method === PaymentMethod.CHEQUE ? normalizedChequeBank || null : null,
          collectedById: session.userId,
          remarks: `Counter Payment (${paymentMode})`,
        },
      });
      await tx.feeInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaid,
          status: newPaid >= Number(freshInv.totalAmount) ? InvoiceStatus.PAID : InvoiceStatus.PARTIAL,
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
        receiptNumber: payment.receiptNumber,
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
      newData: { receiptNumber: payment.receiptNumber, amount: payAmt, paymentMode },
    });

    return NextResponse.json(
      {
        payment: {
          id: payment.id,
          receiptNumber: payment.receiptNumber,
          studentName: `${invoice.student.firstName} ${invoice.student.lastName}`,
          invoiceTitle: invoice.title,
          amount: payAmt,
          method: payment.paymentMethod,
          transactionRef: payment.transactionRef,
          chequeNumber: payment.chequeNumber,
          chequeBank: payment.chequeBank,
          paidAt: payment.paidAt.toISOString(),
        },
      },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof Error && err.message === "INVOICE_SETTLED") {
      return NextResponse.json(
        { error: "This invoice is already PAID or WAIVED." },
        { status: 400 }
      );
    }
    if (err instanceof Error && err.message.startsWith("OVERPAYMENT:")) {
      return NextResponse.json(
        { error: `Overpayment blocked. Remaining due balance is ₹${err.message.split(":")[1]}.` },
        { status: 400 }
      );
    }
    if (err instanceof Error && err.message.startsWith("DUPLICATE_UTR:")) {
      return NextResponse.json(
        { error: `Security Alert: Duplicate UTR already used on ${err.message.split(":")[1]}.` },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: "Counter payment failed" }, { status: 400 });
  }
}
