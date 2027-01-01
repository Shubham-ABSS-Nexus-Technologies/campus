import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { PaymentStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { sendFeeReceiptEmail } from "@/lib/mail";
import { settlePaymentsForOrder } from "@/lib/payments/settle";

export async function POST(req: NextRequest) {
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

    const orderId = String(razorpay_order_id ?? "");
    const paymentId = String(razorpay_payment_id ?? "");

    const intentRows = await prisma.feePayment.findMany({
      where: {
        schoolId,
        ...(targetIds.length > 0 ? { invoiceId: { in: targetIds } } : {}),
        OR: [
          { transactionRef: orderId },
          ...(paymentId
            ? [
                { transactionRef: paymentId },
                { transactionRef: { startsWith: `${paymentId}#` } },
              ]
            : []),
        ],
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
    if (intentRows.length === 0) {
      return NextResponse.json({ error: "Payment intent not found" }, { status: 404 });
    }

    if (session.role === Role.STUDENT) {
      const ownsAll = intentRows.every((p) => p.invoice.student.userId === session.userId);
      if (!ownsAll) {
        return NextResponse.json({ error: "Forbidden: Not your fee invoice." }, { status: 403 });
      }
    } else if (session.role === Role.PARENT) {
      const ownsAll = intentRows.every((p) =>
        p.invoice.student.parents.some((rel) => rel.parent.userId === session.userId)
      );
      if (!ownsAll) {
        return NextResponse.json({ error: "Forbidden: Student is not linked to your parent account." }, { status: 403 });
      }
    }

    const hasPending = intentRows.some((p) => p.status === PaymentStatus.PENDING);
    if (!hasPending) {
      return NextResponse.json({ payment: intentRows[0], payments: intentRows, alreadySettled: true });
    }

    const settledList = await settlePaymentsForOrder({
      orderId,
      razorpayPaymentId: paymentId,
      source: "VERIFY",
      schoolId,
      invoiceIds: targetIds.length > 0 ? targetIds : undefined,
    });

    if (settledList.length === 0) {
      const latestRows = await prisma.feePayment.findMany({
        where: { id: { in: intentRows.map((r) => r.id) }, schoolId },
      });
      return NextResponse.json({
        payment: latestRows[0] ?? intentRows[0],
        payments: latestRows.length > 0 ? latestRows : intentRows,
        alreadySettled: true,
      });
    }

    const totalPaid = settledList.reduce((s, p) => s + Number(p.amount), 0);

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "FEE_PAYMENT_RAZORPAY",
      entityId: settledList[0].id,
      newData: {
        orderId,
        source: "VERIFY",
        invoiceCount: settledList.length,
      },
    });

    try {
      const first = settledList[0];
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
          title: settledList.length > 1 ? `${settledList.length} Monthly Fee Bills` : first.invoiceTitle,
          paymentMethod: "RAZORPAY",
        });
      }
    } catch (mailErr) {
      console.error(
        "Non-blocking Razorpay receipt mail error:",
        mailErr instanceof Error ? mailErr.message : "unknown"
      );
    }

    return NextResponse.json({ payment: settledList[0], payments: settledList });
  } catch (err) {
    console.error(
      "Razorpay verify error:",
      err instanceof Error ? err.message : "unknown"
    );
    return NextResponse.json({ error: "Verification failed" }, { status: 500 });
  }
}
