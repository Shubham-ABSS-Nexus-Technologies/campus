import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { invalidateTenantCache } from "@/lib/tenant-cache";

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
        loginBgUrl: body.loginBgUrl || null,
        principalSignature: body.principalSignature || null,
        whatsappEnabled: Boolean(body.whatsappEnabled),
        phone: body.phone,
        email: body.email,
        ...(typeof body.primaryColor === "string" && body.primaryColor ? { primaryColor: body.primaryColor } : {}),
        ...(typeof body.accentColor === "string" && body.accentColor ? { accentColor: body.accentColor } : {}),
        ...(typeof body.tagline === "string" ? { tagline: body.tagline || null } : {}),
        ...(typeof body.customDomain === "string" ? { customDomain: body.customDomain.trim().toLowerCase() || null } : {}),
        ...(body.institutionType === "SCHOOL" || body.institutionType === "COLLEGE"
          ? { institutionType: body.institutionType }
          : {}),
        ...(typeof body.hasHostel === "boolean" ? { hasHostel: body.hasHostel } : {}),
        ...(typeof body.hasTransport === "boolean" ? { hasTransport: body.hasTransport } : {}),
        ...(typeof body.hasCourseRegistration === "boolean"
          ? { hasCourseRegistration: body.hasCourseRegistration }
          : {}),
        ...(typeof body.hasPlacements === "boolean" ? { hasPlacements: body.hasPlacements } : {}),
        ...(typeof body.hasOnlineExam === "boolean" ? { hasOnlineExam: body.hasOnlineExam } : {}),
        ...(typeof body.hasClubs === "boolean" ? { hasClubs: body.hasClubs } : {}),
        ...(typeof body.hasLibrary === "boolean" ? { hasLibrary: body.hasLibrary } : {}),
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

    invalidateTenantCache(schoolId, prev?.slug);
    return NextResponse.json({ school: updated });
  } catch {
    return NextResponse.json({ error: "Failed to save settings" }, { status: 400 });
  }
}
