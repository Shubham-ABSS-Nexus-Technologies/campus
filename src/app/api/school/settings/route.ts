import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    const prev = await prisma.school.findUnique({ where: { id: schoolId } });
    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: {
        name: body.name,
        address: body.address,
        affiliationNo: body.affiliationNo,
        logoUrl: body.logoUrl || null,
        principalSignature: body.principalSignature || null,
        whatsappEnabled: Boolean(body.whatsappEnabled),
        phone: body.phone,
        email: body.email,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "SCHOOL_SETTINGS",
      entityId: schoolId,
      previousData: { name: prev?.name, affiliationNo: prev?.affiliationNo },
      newData: { name: updated.name, affiliationNo: updated.affiliationNo },
    });

    return NextResponse.json({ school: updated });
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 400 });
  }
}
