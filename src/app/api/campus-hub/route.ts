import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

const inventoryCreateSchema = z.object({
  type: z.literal("inventory"),
  name: z.string().trim().min(2).max(120),
  category: z.string().trim().min(1).max(80).default("General"),
  quantity: z.coerce.number().int().min(0).max(1_000_000),
});

const inventoryPatchSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(2).max(120).optional(),
  category: z.string().trim().min(1).max(80).optional(),
  quantity: z.coerce.number().int().min(0).max(1_000_000).optional(),
  delta: z.coerce.number().int().min(-100_000).max(100_000).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.ACCOUNTANT, Role.STUDENT]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.type === "toggle_club") {
      if (session.role !== Role.STUDENT) {
        return NextResponse.json({ error: "Only students can join clubs" }, { status: 403 });
      }
      const student = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        select: { id: true },
      });
      if (!student) {
        return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
      }
      const clubId = String(body.clubId ?? "");
      const club = await prisma.club.findFirst({ where: { id: clubId, schoolId }, select: { id: true } });
      if (!club) {
        return NextResponse.json({ error: "Club not found in this school" }, { status: 404 });
      }
      const existing = await prisma.clubMembership.findUnique({
        where: { clubId_studentId: { clubId: club.id, studentId: student.id } },
      });
      if (existing) {
        await prisma.clubMembership.delete({ where: { id: existing.id } });
        return NextResponse.json({ joined: false });
      }
      await prisma.clubMembership.create({
        data: { schoolId, clubId: club.id, studentId: student.id },
      });
      return NextResponse.json({ joined: true });
    }

    if (body.type === "inventory") {
      if (session.role !== Role.SCHOOL_ADMIN && session.role !== Role.ACCOUNTANT) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const parsed = inventoryCreateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Valid asset name, category, and non-negative quantity required." },
          { status: 400 }
        );
      }
      const qty = parsed.data.quantity;
      const item = await prisma.inventoryItem.create({
        data: {
          schoolId,
          name: parsed.data.name,
          category: parsed.data.category,
          quantity: qty,
          status: qty <= 5 ? "LOW_STOCK" : "IN_STOCK",
        },
      });
      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "CREATE",
        entityType: "INVENTORY_ITEM",
        entityId: item.id,
        newData: { name: item.name, category: item.category, quantity: item.quantity },
      });
      return NextResponse.json({ item }, { status: 201 });
    }

    if (session.role !== Role.SCHOOL_ADMIN) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.type === "event") {
      const event = await prisma.campusEvent.create({
        data: {
          schoolId,
          title: String(body.title).trim(),
          eventDate: new Date(body.eventDate),
          venue: String(body.venue || "Main Campus").trim(),
          category: String(body.category || "EVENT"),
        },
      });
      return NextResponse.json({ event }, { status: 201 });
    }

    if (body.type === "club") {
      const club = await prisma.club.create({
        data: {
          schoolId,
          name: String(body.name).trim(),
          category: String(body.category || "General").trim(),
          schedule: String(body.schedule || "Fridays 3:00 PM").trim(),
        },
      });
      return NextResponse.json({ club }, { status: 201 });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to save Campus Hub item" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = inventoryPatchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid inventory update payload" }, { status: 400 });
    }

    const d = parsed.data;
    const existing = await prisma.inventoryItem.findFirst({
      where: { id: d.id, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    const nextQty =
      typeof d.quantity === "number"
        ? Math.max(0, d.quantity)
        : Math.max(0, existing.quantity + (d.delta ?? 0));

    const item = await prisma.inventoryItem.update({
      where: { id: existing.id },
      data: {
        ...(d.name ? { name: d.name } : {}),
        ...(d.category ? { category: d.category } : {}),
        quantity: nextQty,
        status: nextQty <= 5 ? "LOW_STOCK" : "IN_STOCK",
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "INVENTORY_ITEM",
      entityId: item.id,
      previousData: { name: existing.name, category: existing.category, quantity: existing.quantity },
      newData: { name: item.name, category: item.category, quantity: item.quantity },
    });

    return NextResponse.json({ item });
  } catch {
    return NextResponse.json({ error: "Failed to update inventory item" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const existing = await prisma.inventoryItem.findFirst({ where: { id, schoolId } });
    if (!existing) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    await prisma.inventoryItem.deleteMany({
      where: { id: existing.id, schoolId },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "DELETE",
      entityType: "INVENTORY_ITEM",
      entityId: existing.id,
      previousData: { name: existing.name, category: existing.category, quantity: existing.quantity },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete inventory item" }, { status: 400 });
  }
}
