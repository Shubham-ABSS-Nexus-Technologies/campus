import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import {
  InvoiceNumberConflictError,
  nextInvoiceNumber,
  withInvoiceNumberRetry,
} from "@/lib/fee/invoice-number";

const MAX_TRANSPORT_MONTHLY_FEE = 100_000;

const createRouteSchema = z.object({
  action: z.literal("CREATE_ROUTE"),
  routeName: z.string().trim().min(1),
  vehicleNumber: z.string().trim().min(1),
  driverName: z.string().trim().min(1),
  driverPhone: z.string().trim().min(1),
  monthlyFee: z.coerce.number().min(0).max(MAX_TRANSPORT_MONTHLY_FEE).default(0),
  stopsText: z.string().optional(),
});

const assignStudentSchema = z.object({
  action: z.literal("ASSIGN_STUDENT"),
  studentId: z.string().trim().min(1),
  routeId: z.string().trim().min(1),
  stopName: z.string().trim().optional(),
  pickupTime: z.string().trim().optional(),
  monthlyFee: z
    .union([
      z.coerce.number().min(0).max(MAX_TRANSPORT_MONTHLY_FEE),
      z.literal(""),
    ])
    .optional(),
  generateInvoice: z.boolean().optional(),
});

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
      const parsed = createRouteSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid transport route input." },
          { status: 400 }
        );
      }

      const stopsArr = String(parsed.data.stopsText ?? "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name) => ({ name, pickupTime: "07:30", dropTime: "14:30" }));

      const route = await prisma.busRoute.create({
        data: {
          schoolId,
          routeName: parsed.data.routeName,
          vehicleNumber: parsed.data.vehicleNumber,
          driverName: parsed.data.driverName,
          driverPhone: parsed.data.driverPhone,
          monthlyFee: parsed.data.monthlyFee,
          stops: stopsArr,
        },
      });
      return NextResponse.json({ route }, { status: 201 });
    }

    if (body.action === "ASSIGN_STUDENT") {
      const parsed = assignStudentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid transport assignment input." },
          { status: 400 }
        );
      }

      const studentId = parsed.data.studentId;
      const routeId = parsed.data.routeId;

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

      const routeDefaultFee = Number(route.monthlyFee);
      const feeOverride =
        parsed.data.monthlyFee !== undefined && parsed.data.monthlyFee !== ""
          ? Number(parsed.data.monthlyFee)
          : routeDefaultFee;
      const isOverride = feeOverride !== routeDefaultFee;

      const { assign, generatedInvoice } = await withInvoiceNumberRetry(({ minNextSeq, markUsedSeq }) =>
        prisma.$transaction(async (tx) => {
          const upserted = await tx.studentTransport.upsert({
            where: { studentId: student.id },
            update: {
              routeId: route.id,
              stopName: parsed.data.stopName || "Main Stop",
              pickupTime: parsed.data.pickupTime || "07:30",
              monthlyFee: feeOverride,
            },
            create: {
              schoolId,
              studentId: student.id,
              routeId: route.id,
              stopName: parsed.data.stopName || "Main Stop",
              pickupTime: parsed.data.pickupTime || "07:30",
              monthlyFee: feeOverride,
            },
          });

          let invoice = null;
          if (parsed.data.generateInvoice && feeOverride > 0) {
            const transportHead = await tx.feeHead.upsert({
              where: { schoolId_name: { schoolId, name: "Transport Fee" } },
              update: {},
              create: { schoolId, name: "Transport Fee", description: "School bus route fee" },
            });
            const invoiceNumber = await nextInvoiceNumber(
              tx,
              schoolId,
              new Date().getFullYear(),
              "INV",
              minNextSeq
            );
            const seqNum = parseInt(invoiceNumber.split("-").pop() ?? "0", 10);
            if (seqNum > 0) markUsedSeq(seqNum);
            invoice = await tx.feeInvoice.create({
              data: {
                schoolId,
                academicYearId: student.academicYearId,
                studentId: student.id,
                invoiceNumber,
                title: `Transport Fee — ${route.routeName} (${upserted.stopName})`,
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

          if (isOverride) {
            await recordAuditLog({
              tx,
              schoolId,
              userId: session.userId,
              action: "CREATE",
              entityType: "TRANSPORT_FEE_OVERRIDE",
              entityId: upserted.id,
              previousData: { routeDefaultFee },
              newData: {
                studentId: student.id,
                routeId: route.id,
                amount: feeOverride,
                generatedInvoiceId: invoice?.id ?? null,
              },
            });
          }

          await recordAuditLog({
            tx,
            schoolId,
            userId: session.userId,
            action: "CREATE",
            entityType: "TRANSPORT_ASSIGNED",
            entityId: upserted.id,
            newData: {
              studentId: student.id,
              routeId: route.id,
              monthlyFee: feeOverride,
              generatedInvoiceId: invoice?.id ?? null,
            },
          });

          return { assign: upserted, generatedInvoice: invoice };
        })
      );

      return NextResponse.json({ assignment: assign, invoice: generatedInvoice }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err) {
    if (err instanceof InvoiceNumberConflictError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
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
