import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "hostel.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "HOSTEL");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "CREATE_ROOM") {
      const room = await prisma.hostelRoom.create({
        data: {
          schoolId,
          blockName: body.blockName,
          roomNumber: body.roomNumber,
          capacity: Number(body.capacity) || 4,
          wardenName: body.wardenName,
        },
      });
      return NextResponse.json({ room }, { status: 201 });
    }

    if (body.action === "ALLOCATE") {
      const roomId = String(body.roomId ?? "").trim();
      const studentId = String(body.studentId ?? "").trim();
      if (!roomId || !studentId) {
        return NextResponse.json({ error: "roomId and studentId are required." }, { status: 400 });
      }

      const [room, student] = await Promise.all([
        prisma.hostelRoom.findFirst({ where: { id: roomId, schoolId }, select: { id: true } }),
        prisma.studentProfile.findFirst({ where: { id: studentId, schoolId }, select: { id: true } }),
      ]);
      if (!room || !student) {
        return NextResponse.json(
          { error: "Hostel room or student not found in your institution." },
          { status: 404 }
        );
      }

      const alloc = await prisma.$transaction(async (tx) => {
        // Hostel residents cannot hold a Bus Transport pass simultaneously
        await tx.studentTransport.deleteMany({
          where: { schoolId, studentId: student.id },
        });
        const created = await tx.hostelAllocation.create({
          data: {
            schoolId,
            roomId: room.id,
            studentId: student.id,
            bedNumber: body.bedNumber ?? "B1",
          },
        });
        await tx.hostelRoom.updateMany({
          where: { id: room.id, schoolId },
          data: { occupiedBeds: { increment: 1 } },
        });
        return created;
      });
      return NextResponse.json({ alloc }, { status: 201 });
    }

    if (body.action === "TOGGLE_OUTPASS") {
      await prisma.hostelAllocation.updateMany({
        where: { id: body.allocationId, schoolId },
        data: { outpassStatus: body.outpassStatus },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "RESOLVE_GATEPASS") {
      const nextStatus = body.status === "REJECTED" ? "REJECTED" : "APPROVED";
      await prisma.gatePass.updateMany({
        where: { id: body.gatePassId, schoolId },
        data: {
          status: nextStatus,
          verifiedById: session.userId,
          verifiedAt: new Date(),
        },
      });
      void logAudit({
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "GATE_PASS_UPDATED",
        entityId: String(body.gatePassId),
        newData: { status: nextStatus },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Hostel operation failed" }, { status: 400 });
  }
}
