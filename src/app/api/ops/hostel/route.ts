import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { logAudit, recordAuditLog } from "@/lib/audit";

const allocateHostelSchema = z.object({
  action: z.literal("ALLOCATE"),
  roomId: z.string().trim().min(1, "roomId and studentId are required."),
  studentId: z.string().trim().min(1, "roomId and studentId are required."),
  bedNumber: z.string().trim().max(20).optional(),
  removeTransport: z.boolean().optional().default(false),
});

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
      const parsed = allocateHostelSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "roomId and studentId are required." },
          { status: 400 }
        );
      }

      const { roomId, studentId, bedNumber, removeTransport } = parsed.data;

      const [room, student, activeTransports] = await Promise.all([
        prisma.hostelRoom.findFirst({ where: { id: roomId, schoolId }, select: { id: true } }),
        prisma.studentProfile.findFirst({ where: { id: studentId, schoolId }, select: { id: true } }),
        prisma.studentTransport.findMany({
          where: { schoolId, studentId },
          select: { id: true, routeId: true },
        }),
      ]);
      if (!room || !student) {
        return NextResponse.json(
          { error: "Hostel room or student not found in your institution." },
          { status: 404 }
        );
      }

      if (activeTransports.length > 0 && !removeTransport) {
        return NextResponse.json(
          {
            error:
              "Student currently has an active bus transport assignment. Remove the transport assignment first or explicitly confirm removal.",
          },
          { status: 409 }
        );
      }

      const alloc = await prisma.$transaction(async (tx) => {
        if (activeTransports.length > 0 && removeTransport) {
          await tx.studentTransport.deleteMany({
            where: { schoolId, studentId: student.id },
          });
          await recordAuditLog({
            tx,
            schoolId,
            userId: session.userId,
            action: "UPDATE",
            entityType: "STUDENT_TRANSPORT_REMOVED",
            entityId: student.id,
            newData: {
              removedCount: activeTransports.length,
              roomId: room.id,
              actorUserId: session.userId,
            },
          });
        }

        const created = await tx.hostelAllocation.create({
          data: {
            schoolId,
            roomId: room.id,
            studentId: student.id,
            bedNumber: bedNumber ?? "B1",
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
