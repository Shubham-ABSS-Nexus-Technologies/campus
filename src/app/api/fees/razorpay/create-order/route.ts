import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { invoiceId } = await req.json();

    const invoice = await prisma.feeInvoice.findFirst({
      where: { id: invoiceId, schoolId },
      include: { student: true },
    });
    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    if (session.role === Role.STUDENT && invoice.student.userId !== session.userId) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const balance = Math.max(Number(invoice.totalAmount) - Number(invoice.paidAmount), 0);
    if (balance <= 0) {
      return NextResponse.json({ error: "Invoice already paid" }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json({
        mode: "MOCK",
        amountInPaise: Math.round(balance * 100),
        currency: "INR",
      });
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${authHeader}`,
      },
      body: JSON.stringify({
        amount: Math.round(balance * 100),
        currency: "INR",
        receipt: invoice.invoiceNumber,
        notes: { schoolId, invoiceId: invoice.id, studentId: invoice.studentId },
      }),
    });

    if (!rzpRes.ok) {
      const errText = await rzpRes.text();
      console.error("Razorpay order error:", errText);
      return NextResponse.json({ error: "Failed to create Razorpay order" }, { status: 502 });
    }

    const order = await rzpRes.json();
    const count = await prisma.feePayment.count({ where: { schoolId } });
    const receiptNumber = `RCPT-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;

    await prisma.feePayment.create({
      data: {
        schoolId,
        invoiceId: invoice.id,
        studentId: invoice.studentId,
        receiptNumber,
        amount: balance,
        paymentMethod: PaymentMethod.UPI,
        transactionRef: order.id,
        status: PaymentStatus.PENDING,
        remarks: "Razorpay Order Created",
      },
    });

    return NextResponse.json({
      mode: "RAZORPAY",
      orderId: order.id,
      amountInPaise: order.amount,
      currency: order.currency,
      keyId,
    });
  } catch (err) {
    console.error("Create order error:", err);
    return NextResponse.json({ error: "Order creation failed" }, { status: 500 });
  }
}
