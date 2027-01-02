import { NextRequest, NextResponse } from "next/server";
import { DeliveryChannel, DeliveryStatus, Role } from "@prisma/client";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const isAllowed =
      session.role === Role.SUPER_ADMIN ||
      session.role === Role.SCHOOL_ADMIN ||
      hasActivePermission(session, "admissions.manage") ||
      session.activeRoleCode === "RECEPTIONIST";

    if (!isAllowed) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const requestedSchoolId = req.nextUrl.searchParams.get("schoolId")?.trim();
    const schoolId =
      session.role === Role.SUPER_ADMIN && requestedSchoolId
        ? requestedSchoolId
        : assertTenantId(session.schoolId);

    const [
      school,
      failedEmails,
      failedWhatsapps,
      totalSentEmail,
      totalFailedEmail,
      totalSentWhatsapp,
      totalFailedWhatsapp,
    ] = await Promise.all([
      prisma.school.findUnique({
        where: { id: schoolId },
        select: { credentialDeliveryMode: true },
      }),
      prisma.credentialDeliveryLog.findMany({
        where: {
          schoolId,
          channel: DeliveryChannel.EMAIL,
          status: DeliveryStatus.FAILED,
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.credentialDeliveryLog.findMany({
        where: {
          schoolId,
          channel: DeliveryChannel.WHATSAPP,
          status: DeliveryStatus.FAILED,
        },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      prisma.credentialDeliveryLog.count({
        where: { schoolId, channel: DeliveryChannel.EMAIL, status: DeliveryStatus.SENT },
      }),
      prisma.credentialDeliveryLog.count({
        where: { schoolId, channel: DeliveryChannel.EMAIL, status: DeliveryStatus.FAILED },
      }),
      prisma.credentialDeliveryLog.count({
        where: { schoolId, channel: DeliveryChannel.WHATSAPP, status: DeliveryStatus.SENT },
      }),
      prisma.credentialDeliveryLog.count({
        where: { schoolId, channel: DeliveryChannel.WHATSAPP, status: DeliveryStatus.FAILED },
      }),
    ]);

    return NextResponse.json({
      credentialDeliveryMode: school?.credentialDeliveryMode ?? "EMAIL",
      failedEmails,
      failedWhatsapps,
      summary: {
        totalSentEmail,
        totalFailedEmail,
        totalSentWhatsapp,
        totalFailedWhatsapp,
      },
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    return NextResponse.json(
      { error: msg === "UNAUTHORIZED" ? "Unauthorized" : "Failed to load delivery reports" },
      { status: msg === "UNAUTHORIZED" ? 401 : 400 }
    );
  }
}
