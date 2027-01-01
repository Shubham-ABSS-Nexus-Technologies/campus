import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { calculateSubscriptionAmount, getPlanPreset } from "@/lib/plan-limits";
import { invalidateTenantCache } from "@/lib/tenant-cache";
import { logAudit } from "@/lib/audit";
import { randomDigits } from "@/lib/random";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    const planTier = String(body.planTier ?? "GROWTH");
    const billingCycle = body.billingCycle === "ANNUAL" ? "ANNUAL" : "MONTHLY";

    const [schoolMeta, activeStudents] = await Promise.all([
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { institutionType: true },
      }),
      prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
    ]);

    const instType = schoolMeta?.institutionType === "COLLEGE" ? "COLLEGE" : "SCHOOL";
    const pricing = calculateSubscriptionAmount({
      planCode: planTier,
      institutionType: instType,
      activeStudents,
      billingCycle,
    });
    const spec = pricing.spec;
    const baseAmount = pricing.baseAmount;
    const gstAmount = pricing.gstAmount;
    const totalPayable = pricing.totalPayable;

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;

    if (body.action === "CREATE_ORDER") {
      if (keyId && keySecret) {
        const authHeader = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
        const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Basic ${authHeader}`,
          },
          body: JSON.stringify({
            amount: totalPayable * 100,
            currency: "INR",
            receipt: `SUB-${schoolId.slice(-6)}-${Date.now()}`,
            notes: { schoolId, planTier: spec.code, billingCycle },
          }),
        });
        if (!rzpRes.ok) {
          return NextResponse.json({ error: "Failed to initiate Razorpay subscription order" }, { status: 502 });
        }
        const order = await rzpRes.json();
        return NextResponse.json({
          mode: "RAZORPAY",
          orderId: order.id,
          keyId,
          amountInPaise: order.amount,
          baseAmount,
          gstAmount,
          totalPayable,
        });
      }

      return NextResponse.json({
        mode: "MANUAL_CONFIRM",
        baseAmount,
        gstAmount,
        totalPayable,
      });
    }

    // CONFIRM_UPGRADE (or legacy direct upgrade with verification when Razorpay keys active)
    if (keyId && keySecret && body.razorpayOrderId && body.razorpayPaymentId && body.razorpaySignature) {
      const expected = crypto
        .createHmac("sha256", keySecret)
        .update(`${body.razorpayOrderId}|${body.razorpayPaymentId}`)
        .digest("hex");
      if (expected !== body.razorpaySignature) {
        return NextResponse.json({ error: "Invalid Razorpay payment signature." }, { status: 400 });
      }
    } else if (body.action === "CONFIRM_UPGRADE" && !body.confirmed) {
      return NextResponse.json({ error: "Please confirm subscription terms before activating." }, { status: 400 });
    }

    const days = billingCycle === "ANNUAL" ? 365 : 30;
    const expiresAt = new Date(Date.now() + days * 86400000);
    const invoiceRef = `CC-SUB-${new Date().getFullYear()}-${randomDigits(4)}`;
    const preset = getPlanPreset(planTier, instType);

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: {
        subscriptionPlan: preset.subscriptionPlan,
        studentCap: preset.studentCap,
        enabledModules: preset.enabledModules,
        hasHostel: preset.hasHostel,
        hasTransport: preset.hasTransport,
        hasCourseRegistration: preset.hasCourseRegistration,
        hasPlacements: preset.hasPlacements,
        hasOnlineExam: preset.hasOnlineExam,
        hasClubs: preset.hasClubs,
        hasLibrary: preset.hasLibrary,
        subscriptionExpiresAt: expiresAt,
      },
      select: {
        id: true,
        slug: true,
        subscriptionPlan: true,
        studentCap: true,
        subscriptionExpiresAt: true,
      },
    });
    invalidateTenantCache(updated.id, updated.slug);

    await logAudit({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "SUBSCRIPTION_UPGRADED",
      entityId: invoiceRef,
      newData: {
        invoiceRef,
        planTier: spec.code,
        billingCycle,
        baseAmount,
        gstAmount,
        totalPayable,
        paymentRef: body.razorpayPaymentId ?? "DIRECT_INVOICE_ACTIVATION",
        expiresAt: expiresAt.toISOString(),
      },
    });

    return NextResponse.json({
      ok: true,
      school: updated,
      invoiceRef,
      totalPayable,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upgrade failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}
