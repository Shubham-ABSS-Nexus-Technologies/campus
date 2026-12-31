import { NextRequest, NextResponse } from "next/server";
import { PaymentMethod, PaymentStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { fetchWithTimeout } from "@/lib/timeout";
import { logError, observeApi } from "@/lib/logger";
import { withCircuitBreaker } from "@/lib/circuit-breaker";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { withIdempotency } from "@/lib/idempotency";

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/fees/razorpay/create-order", method: "POST" }, async () => {
    try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    if (session.role === Role.PARENT || session.role === Role.STUDENT) {
      if (session.homeSchoolId && session.homeSchoolId !== schoolId) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    } else {
      const branchCheck = assertBranchPermission(session, schoolId, "fees.collect", {
        allowHomeRoles: [Role.ACCOUNTANT, Role.SCHOOL_ADMIN],
      });
      if (!branchCheck.ok) {
        return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
      }
    }
    const rl = await checkDistributedRateLimit(`rzp-order:${schoolId}:${session.userId}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many payment attempts. Please wait a minute." }, { status: 429 });
    }
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ONLINE_PAYMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const rawBody = await req.text();
    return withIdempotency(
      req,
      { scope: `POST:/api/fees/razorpay/create-order:${schoolId}:${session.userId}`, rawBody },
      async () => {
        const body = rawBody ? JSON.parse(rawBody) : {};

    const ids: string[] = Array.isArray(body.invoiceIds)
      ? body.invoiceIds.map(String).filter(Boolean)
      : body.invoiceId
      ? [String(body.invoiceId)]
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: "Invoice ID is required" }, { status: 400 });
    }

    const invoices = await prisma.feeInvoice.findMany({
      where: { id: { in: ids }, schoolId },
      include: {
        student: {
          include: {
            parents: { select: { parent: { select: { userId: true } } } },
          },
        },
      },
    });
    if (invoices.length === 0) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (session.role === Role.STUDENT && invoices.some((inv) => inv.student.userId !== session.userId)) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (
      session.role === Role.PARENT &&
      invoices.some((inv) => !inv.student.parents.some((rel) => rel.parent.userId === session.userId))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const payable = invoices
      .map((inv) => ({ inv, balance: Math.max(Number(inv.totalAmount) - Number(inv.paidAmount), 0) }))
      .filter((x) => x.balance > 0 && x.inv.status !== "WAIVED");

    const totalBalance = Math.round(payable.reduce((s, x) => s + x.balance, 0) * 100) / 100;
    if (totalBalance <= 0) {
      return NextResponse.json({ error: "Selected invoices are already paid" }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!keyId || !keySecret) {
      return NextResponse.json({
        mode: "MOCK",
        amountInPaise: Math.round(totalBalance * 100),
        currency: "INR",
      });
    }

    const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
    const rzpRes = await withCircuitBreaker("razorpay_orders", () =>
      fetchWithTimeout("https://api.razorpay.com/v1/orders", {
        method: "POST",
        timeoutMs: 12_000,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Basic ${authHeader}`,
        },
        body: JSON.stringify({
          amount: Math.round(totalBalance * 100),
          currency: "INR",
          receipt: payable.length === 1 ? payable[0].inv.invoiceNumber : `BATCH-${Date.now()}`,
          notes: {
            schoolId,
            invoiceIds: payable.map((p) => p.inv.id).join(","),
            studentId: payable[0].inv.studentId,
          },
        }),
      })
    );

    if (!rzpRes.ok) {
      const errText = await rzpRes.text();
      logError({ event: "razorpay_order_error", status: rzpRes.status, error: errText.slice(0, 300) });
      return NextResponse.json({ error: "Failed to create Razorpay order" }, { status: 502 });
    }

    const order = await rzpRes.json();
    let count = await prisma.feePayment.count({ where: { schoolId } });

    await prisma.$transaction(
      payable.map(({ inv, balance }) => {
        count++;
        const receiptNumber = `RCPT-${new Date().getFullYear()}-${String(count).padStart(5, "0")}`;
        return prisma.feePayment.create({
          data: {
            schoolId,
            invoiceId: inv.id,
            studentId: inv.studentId,
            receiptNumber,
            amount: balance,
            paymentMethod: PaymentMethod.UPI,
            transactionRef: order.id,
            status: PaymentStatus.PENDING,
            remarks: payable.length > 1 ? `Razorpay Batch Order (${payable.length} invoices)` : "Razorpay Order Created",
          },
        });
      })
    );

    return NextResponse.json({
      mode: "RAZORPAY",
      orderId: order.id,
      amountInPaise: order.amount,
      currency: order.currency,
      keyId,
    });
      }
    );
    } catch (err) {
      logError({
        event: "create_razorpay_order_error",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Order creation failed" }, { status: 500 });
    }
  });
}
