import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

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

    const visitorName = String(body.visitorName ?? "").trim();
    const phone = String(body.phone ?? "").trim();
    const purpose = String(body.purpose ?? "").trim();
    const personToMeet = String(body.personToMeet ?? "").trim();
    if (!visitorName || !phone || !purpose || !personToMeet) {
      return NextResponse.json({ error: "All visitor fields are required." }, { status: 400 });
    }

    const log = await prisma.visitorLog.create({
      data: {
        schoolId,
        visitorName,
        phone,
        purpose,
        personToMeet,
        type: body.type === "CALL_ENQUIRY" ? "CALL_ENQUIRY" : "VISITOR",
        notes: body.notes ? String(body.notes).trim() : null,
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
    const body = await req.json();
    const id = String(body.id ?? "");
    const existing = await prisma.visitorLog.findFirst({ where: { id, schoolId } });
    if (!existing) return NextResponse.json({ error: "Log not found" }, { status: 404 });

    const updated = await prisma.visitorLog.update({
      where: { id: existing.id },
      data: {
        ...(body.visitorName ? { visitorName: String(body.visitorName).trim() } : {}),
        ...(body.phone ? { phone: String(body.phone).trim() } : {}),
        ...(body.purpose ? { purpose: String(body.purpose).trim() } : {}),
        ...(body.personToMeet ? { personToMeet: String(body.personToMeet).trim() } : {}),
        ...(body.type ? { type: body.type === "CALL_ENQUIRY" ? "CALL_ENQUIRY" : "VISITOR" } : {}),
        ...(body.notes !== undefined ? { notes: body.notes ? String(body.notes).trim() : null } : {}),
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
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing log id" }, { status: 400 });

    await prisma.visitorLog.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete visitor log" }, { status: 400 });
  }
}
