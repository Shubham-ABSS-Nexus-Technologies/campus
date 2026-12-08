import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "CREATE_ROUTE") {
      const stopsArr = String(body.stopsText ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name, pickupTime: "07:30", dropTime: "14:30" }));

      const route = await prisma.busRoute.create({
        data: {
          schoolId,
          routeName: body.routeName,
          vehicleNumber: body.vehicleNumber,
          driverName: body.driverName,
          driverPhone: body.driverPhone,
          stops: stopsArr,
        },
      });
      return NextResponse.json({ route }, { status: 201 });
    }

    if (body.action === "ASSIGN_STUDENT") {
      const assign = await prisma.studentTransport.upsert({
        where: { studentId: body.studentId },
        update: {
          routeId: body.routeId,
          stopName: body.stopName,
          pickupTime: body.pickupTime ?? "07:30",
        },
        create: {
          schoolId,
          studentId: body.studentId,
          routeId: body.routeId,
          stopName: body.stopName,
          pickupTime: body.pickupTime ?? "07:30",
        },
      });
      return NextResponse.json({ assignment: assign }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Transport operation failed" }, { status: 400 });
  }
}
