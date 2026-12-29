import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";

export async function GET() {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const routes = await prisma.busRoute.findMany({
      where: { schoolId, isActive: true },
      orderBy: { routeName: "asc" },
    });
    return NextResponse.json({ routes });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (
      !hasActivePermission(session, "transport.drive") &&
      !hasActivePermission(session, "transport.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { routeId, latitude, longitude, speed, currentStop, tripStatus } = await req.json();

    await prisma.busRoute.updateMany({
      where: { id: routeId, schoolId },
      data: {
        ...(latitude !== undefined ? { latitude: Number(latitude) } : {}),
        ...(longitude !== undefined ? { longitude: Number(longitude) } : {}),
        ...(speed !== undefined ? { speed: Number(speed) } : {}),
        ...(currentStop ? { currentStop } : {}),
        ...(tripStatus ? { tripStatus } : {}),
        gpsUpdatedAt: new Date(),
      },
    });

    return NextResponse.json({ ok: true, updatedAt: new Date().toISOString() });
  } catch {
    return NextResponse.json({ error: "GPS update failed" }, { status: 400 });
  }
}
