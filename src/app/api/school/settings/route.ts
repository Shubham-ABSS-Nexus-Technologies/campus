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
        ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim() } : {}),
        ...(typeof body.address === "string" ? { address: body.address } : {}),
        ...(typeof body.affiliationNo === "string" ? { affiliationNo: body.affiliationNo } : {}),
        ...(body.logoUrl !== undefined ? { logoUrl: body.logoUrl || null } : {}),
        ...(body.loginBgUrl !== undefined ? { loginBgUrl: body.loginBgUrl || null } : {}),
        ...(body.principalSignature !== undefined
          ? { principalSignature: body.principalSignature || null }
          : {}),
        ...(typeof body.whatsappEnabled === "boolean"
          ? { whatsappEnabled: body.whatsappEnabled }
          : {}),
        ...(typeof body.phone === "string" && body.phone.trim() ? { phone: body.phone.trim() } : {}),
        ...(typeof body.email === "string" && body.email.trim() ? { email: body.email.trim() } : {}),
        ...(typeof body.primaryColor === "string" && body.primaryColor
          ? { primaryColor: body.primaryColor }
          : {}),
        ...(typeof body.accentColor === "string" && body.accentColor
          ? { accentColor: body.accentColor }
          : {}),
        ...(typeof body.tagline === "string" ? { tagline: body.tagline || null } : {}),
        ...(typeof body.admissionsOpen === "boolean"
          ? { admissionsOpen: body.admissionsOpen }
          : {}),
        ...(typeof body.customDomain === "string"
          ? { customDomain: body.customDomain.trim().toLowerCase() || null }
          : {}),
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
