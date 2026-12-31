import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const phoneFieldSchema = z
  .string()
  .trim()
  .regex(/^[\d\s+\-().]+$/, "Please enter a valid phone number.")
  .refine((val) => {
    const digits = val.replace(/\D/g, "");
    return digits.length >= 8 && digits.length <= 15;
  }, "Phone number must contain 8 to 15 digits.");

const createVisitorSchema = z.object({
  visitorName: z.string().trim().min(2, "Visitor name is required").max(100),
  phone: phoneFieldSchema,
  purpose: z.string().trim().min(2, "Purpose is required").max(200),
  personToMeet: z.string().trim().min(2, "Person to meet is required").max(200),
  type: z.enum(["VISITOR", "CALL_ENQUIRY"]).optional().default("VISITOR"),
  notes: z.string().trim().max(500).optional(),
});

const patchVisitorSchema = z.object({
  id: z.string().trim().min(1),
  visitorName: z.string().trim().min(2).max(100).optional(),
  phone: phoneFieldSchema.optional(),
  purpose: z.string().trim().min(2).max(200).optional(),
  personToMeet: z.string().trim().min(2).max(200).optional(),
  type: z.enum(["VISITOR", "CALL_ENQUIRY"]).optional(),
  notes: z.union([z.string().trim().max(500), z.null()]).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "frontdesk.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "CHECK_OUT") {
      await prisma.visitorLog.updateMany({
        where: { id: String(body.id ?? ""), schoolId },
        data: { checkOutAt: new Date() },
      });
      return NextResponse.json({ ok: true, checkOutAt: new Date().toISOString() });
    }

    const parsed = createVisitorSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "All visitor fields are required." },
        { status: 400 }
      );
    }

    const log = await prisma.visitorLog.create({
      data: {
        schoolId,
        visitorName: parsed.data.visitorName,
        phone: parsed.data.phone,
        purpose: parsed.data.purpose,
        personToMeet: parsed.data.personToMeet,
        type: parsed.data.type,
        notes: parsed.data.notes || null,
      },
    });
    return NextResponse.json({ log }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Front desk operation failed" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "frontdesk.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = patchVisitorSchema.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid visitor log update." },
        { status: 400 }
      );
    }

    const existing = await prisma.visitorLog.findFirst({
      where: { id: parsed.data.id, schoolId },
    });
    if (!existing) return NextResponse.json({ error: "Log not found" }, { status: 404 });

    const updated = await prisma.visitorLog.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.visitorName !== undefined ? { visitorName: parsed.data.visitorName } : {}),
        ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
        ...(parsed.data.purpose !== undefined ? { purpose: parsed.data.purpose } : {}),
        ...(parsed.data.personToMeet !== undefined ? { personToMeet: parsed.data.personToMeet } : {}),
        ...(parsed.data.type !== undefined ? { type: parsed.data.type } : {}),
        ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes || null } : {}),
      },
    });

    return NextResponse.json({ log: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update visitor log" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "frontdesk.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id")?.trim() ?? "";
    if (!id) return NextResponse.json({ error: "Missing log id" }, { status: 400 });

    const existing = await prisma.visitorLog.findFirst({
      where: { id, schoolId },
      select: { id: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Log not found" }, { status: 404 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.visitorLog.deleteMany({ where: { id: existing.id, schoolId } });
      await recordAuditLog({
        tx,
        schoolId,
        userId: session.userId,
        action: "DELETE",
        entityType: "VISITOR_LOG",
        entityId: existing.id,
        newData: { actorUserId: session.userId },
      });
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete visitor log" }, { status: 400 });
  }
}
