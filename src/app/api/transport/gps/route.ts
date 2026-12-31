import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { canViewFullGpsRoutes, projectBusRouteForRider } from "@/lib/transport-gps";

const gpsUpdateSchema = z.object({
  routeId: z.string().trim().min(1, "routeId is required"),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  speed: z.coerce.number().int().min(0).max(200).optional(),
  currentStop: z.string().trim().max(120).optional(),
  tripStatus: z.enum(["NOT_STARTED", "IN_TRANSIT", "COMPLETED"]).optional(),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }

    if (canViewFullGpsRoutes(session)) {
      const routes = await prisma.busRoute.findMany({
        where: { schoolId, isActive: true },
        orderBy: { routeName: "asc" },
      });
      return NextResponse.json({ routes });
    }

    if (session.role === Role.STUDENT || session.role === Role.PARENT) {
      const [school, routes] = await Promise.all([
        prisma.school.findUnique({
          where: { id: schoolId },
          select: { showDriverDetailsToParents: true },
        }),
        prisma.busRoute.findMany({
          where: {
            schoolId,
            isActive: true,
            students: {
              some: {
                schoolId,
                student:
                  session.role === Role.STUDENT
                    ? { userId: session.userId, schoolId }
                    : {
                        schoolId,
                        parents: {
                          some: {
                            schoolId,
                            parent: { userId: session.userId, schoolId },
                          },
                        },
                      },
              },
            },
          },
          select: {
            id: true,
            routeName: true,
            driverName: true,
            vehicleNumber: true,
            latitude: true,
            longitude: true,
            speed: true,
            currentStop: true,
            tripStatus: true,
            gpsUpdatedAt: true,
            createdAt: true,
          },
          orderBy: { routeName: "asc" },
        }),
      ]);

      const showDriverDetails = Boolean(
        school?.showDriverDetailsToParents && session.role === Role.PARENT
      );

      return NextResponse.json({
        routes: routes.map((r) => projectBusRouteForRider(r, { showDriverDetails })),
      });
    }

    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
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

    const rawBody = await req.json().catch(() => null);
    const parsed = gpsUpdateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid GPS update payload" },
        { status: 400 }
      );
    }

    const { routeId, latitude, longitude, speed, currentStop, tripStatus } = parsed.data;
    const now = new Date();

    const updated = await prisma.busRoute.updateMany({
      where: { id: routeId, schoolId },
      data: {
        ...(latitude !== undefined ? { latitude } : {}),
        ...(longitude !== undefined ? { longitude } : {}),
        ...(speed !== undefined ? { speed } : {}),
        ...(currentStop ? { currentStop } : {}),
        ...(tripStatus ? { tripStatus } : {}),
        gpsUpdatedAt: now,
      },
    });

    if (updated.count === 0) {
      return NextResponse.json({ error: "Route not found" }, { status: 404 });
    }

    return NextResponse.json({ ok: true, updatedAt: now.toISOString() });
  } catch {
    return NextResponse.json({ error: "GPS update failed" }, { status: 400 });
  }
}
