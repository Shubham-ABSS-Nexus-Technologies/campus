import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getPlanSpec } from "@/lib/plan-limits";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { planTier, billingCycle } = await req.json();

    const spec = getPlanSpec(planTier);
    const days = billingCycle === "ANNUAL" ? 365 : 30;
    const expiresAt = new Date(Date.now() + days * 86400000);

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: {
        subscriptionPlan: spec.code,
        studentCap: spec.maxStudents,
        subscriptionExpiresAt: expiresAt,
      },
      select: {
        id: true,
        subscriptionPlan: true,
        studentCap: true,
        subscriptionExpiresAt: true,
      },
    });

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "SUBSCRIPTION_UPGRADED",
      entityId: schoolId,
      newData: { planTier: spec.code, billingCycle: billingCycle ?? "MONTHLY", expiresAt: expiresAt.toISOString() },
    });

    return NextResponse.json({ ok: true, school: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upgrade failed";
    return NextResponse.json({ error: msg }, { status: msg === "UNAUTHORIZED" ? 401 : 400 });
  }
}
