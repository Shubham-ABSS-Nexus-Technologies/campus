import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "transport.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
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
          routeName: String(body.routeName).trim(),
          vehicleNumber: String(body.vehicleNumber).trim(),
          driverName: String(body.driverName).trim(),
          driverPhone: String(body.driverPhone).trim(),
          monthlyFee: Math.max(0, Number(body.monthlyFee) || 0),
          stops: stopsArr,
        },
      });
      return NextResponse.json({ route }, { status: 201 });
    }

    if (body.action === "ASSIGN_STUDENT") {
      const studentId = String(body.studentId ?? "");
      const routeId = String(body.routeId ?? "");

      const [student, route, hostelAlloc] = await Promise.all([
        prisma.studentProfile.findFirst({ where: { id: studentId, schoolId } }),
        prisma.busRoute.findFirst({ where: { id: routeId, schoolId } }),
        prisma.hostelAllocation.findFirst({
          where: { schoolId, studentId },
          include: { room: { select: { blockName: true, roomNumber: true } } },
        }),
      ]);

      if (!student || !route) {
        return NextResponse.json({ error: "Student or bus route not found." }, { status: 404 });
      }

      if (hostelAlloc) {
        return NextResponse.json(
          {
            error: `Hostel Resident Restriction: ${student.firstName} ${student.lastName} pehle se Hostel (${hostelAlloc.room.blockName} #${hostelAlloc.room.roomNumber}) mein hai, isliye isko Transport nahi lag sakta.`,
          },
          { status: 400 }
        );
      }

      const feeOverride =
        body.monthlyFee !== undefined && body.monthlyFee !== ""
          ? Math.max(0, Number(body.monthlyFee) || 0)
          : Number(route.monthlyFee);

      const assign = await prisma.studentTransport.upsert({
        where: { studentId: student.id },
        update: {
          routeId: route.id,
          stopName: String(body.stopName || "Main Stop").trim(),
          pickupTime: String(body.pickupTime || "07:30"),
          monthlyFee: feeOverride,
        },
        create: {
          schoolId,
          studentId: student.id,
          routeId: route.id,
          stopName: String(body.stopName || "Main Stop").trim(),
          pickupTime: String(body.pickupTime || "07:30"),
          monthlyFee: feeOverride,
        },
      });

      let generatedInvoice = null;
      if (body.generateInvoice && feeOverride > 0) {
        const transportHead = await prisma.feeHead.upsert({
          where: { schoolId_name: { schoolId, name: "Transport Fee" } },
          update: {},
          create: { schoolId, name: "Transport Fee", description: "School bus route fee" },
        });
        const count = await prisma.feeInvoice.count({ where: { schoolId } });
        const invoiceNumber = `INV-${new Date().getFullYear()}-${String(count + 1).padStart(5, "0")}`;
        generatedInvoice = await prisma.feeInvoice.create({
          data: {
            schoolId,
            academicYearId: student.academicYearId,
            studentId: student.id,
            invoiceNumber,
            title: `Transport Fee — ${route.routeName} (${assign.stopName})`,
            dueDate: new Date(Date.now() + 10 * 86400000),
            baseAmount: feeOverride,
            discountAmount: 0,
            totalAmount: feeOverride,
            items: {
              create: {
                schoolId,
                feeHeadId: transportHead.id,
                amount: feeOverride,
              },
            },
          },
        });
      }

      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "CREATE",
        entityType: "TRANSPORT_ASSIGNED",
        entityId: assign.id,
        newData: { studentId: student.id, routeId: route.id, monthlyFee: feeOverride, generatedInvoiceId: generatedInvoice?.id ?? null },
      });

      return NextResponse.json({ assignment: assign, invoice: generatedInvoice }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    console.error("Transport operation error:", err);
    return NextResponse.json({ error: "Transport operation failed" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "transport.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    await prisma.studentTransport.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to remove transport assignment" }, { status: 400 });
  }
}
