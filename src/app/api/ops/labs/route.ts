import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "lab.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "ADD_ASSET") {
      const labName = String(body.labName ?? "").trim();
      const itemName = String(body.itemName ?? "").trim();
      if (!labName || !itemName) {
        return NextResponse.json({ error: "Lab name and equipment name are required." }, { status: 400 });
      }
      const asset = await prisma.labAsset.create({
        data: {
          schoolId,
          labName,
          itemName,
          quantity: Math.max(1, Number(body.quantity) || 1),
          condition: body.condition === "NEEDS_REPAIR" ? "NEEDS_REPAIR" : "GOOD",
        },
      });
      return NextResponse.json({ asset }, { status: 201 });
    }

    if (body.action === "BOOK_SLOT") {
      const labName = String(body.labName ?? "").trim();
      const className = String(body.className ?? "").trim();
      const teacherName = String(body.teacherName ?? "").trim();
      const slotDate = new Date(body.slotDate);
      const slotTime = String(body.slotTime ?? "").trim();
      const topic = String(body.topic ?? "").trim();

      if (!labName || !className || !teacherName || !slotTime || !topic || Number.isNaN(slotDate.getTime())) {
        return NextResponse.json({ error: "All practical booking fields are required." }, { status: 400 });
      }

      const clash = await prisma.labBooking.findFirst({
        where: { schoolId, labName, slotDate, slotTime },
      });
      if (clash) {
        return NextResponse.json(
          { error: `Slot clash: ${labName} is already booked on ${String(body.slotDate)} (${slotTime}) by ${clash.className}.` },
          { status: 409 }
        );
      }

      const booking = await prisma.labBooking.create({
        data: {
          schoolId,
          labName,
          className,
          teacherName,
          slotDate,
          slotTime,
          topic,
        },
      });
      return NextResponse.json({ booking }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Lab operation failed" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "lab.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    const asset = await prisma.labAsset.findFirst({
      where: { id: String(body.id ?? ""), schoolId },
    });
    if (!asset) return NextResponse.json({ error: "Lab equipment not found" }, { status: 404 });

    const updated = await prisma.labAsset.update({
      where: { id: asset.id },
      data: {
        ...(body.itemName ? { itemName: String(body.itemName).trim() } : {}),
        ...(body.quantity !== undefined ? { quantity: Math.max(0, Number(body.quantity)) } : {}),
        ...(body.condition ? { condition: body.condition === "NEEDS_REPAIR" ? "NEEDS_REPAIR" : "GOOD" } : {}),
      },
    });
    return NextResponse.json({ asset: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update lab equipment" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "lab.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const kind = req.nextUrl.searchParams.get("kind") ?? "";
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    if (kind === "booking") {
      await prisma.labBooking.deleteMany({ where: { id, schoolId } });
      return NextResponse.json({ ok: true });
    }

    await prisma.labAsset.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Delete failed" }, { status: 400 });
  }
}
