import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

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
      const existing = await prisma.clubMembership.findUnique({
        where: { clubId_studentId: { clubId, studentId: student.id } },
      });
      if (existing) {
        await prisma.clubMembership.delete({ where: { id: existing.id } });
        return NextResponse.json({ joined: false });
      }
      await prisma.clubMembership.create({
        data: { schoolId, clubId, studentId: student.id },
      });
      return NextResponse.json({ joined: true });
    }

    if (body.type === "inventory") {
      if (session.role !== Role.SCHOOL_ADMIN && session.role !== Role.ACCOUNTANT) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const qty = Math.max(0, Number(body.quantity) || 0);
      const item = await prisma.inventoryItem.create({
        data: {
          schoolId,
          name: String(body.name).trim(),
          category: String(body.category || "General").trim(),
          quantity: qty,
          status: qty < 10 ? "LOW_STOCK" : "IN_STOCK",
        },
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
    const body = await req.json();

    const id = String(body.id ?? "");
    const existing = await prisma.inventoryItem.findFirst({
      where: { id, schoolId },
    });
    if (!existing) {
      return NextResponse.json({ error: "Inventory item not found" }, { status: 404 });
    }

    const nextQty =
      typeof body.quantity === "number"
        ? Math.max(0, body.quantity)
        : Math.max(0, existing.quantity + Number(body.delta || 0));

    const item = await prisma.inventoryItem.update({
      where: { id: existing.id },
      data: {
        ...(typeof body.name === "string" && body.name.trim() ? { name: body.name.trim() } : {}),
        ...(typeof body.category === "string" && body.category.trim()
          ? { category: body.category.trim() }
          : {}),
        quantity: nextQty,
        status: nextQty <= 5 ? "LOW_STOCK" : "IN_STOCK",
      },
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

    await prisma.inventoryItem.deleteMany({
      where: { id, schoolId },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete inventory item" }, { status: 400 });
  }
}
