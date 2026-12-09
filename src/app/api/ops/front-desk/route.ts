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
        where: { id: body.id, schoolId },
        data: { checkOutAt: new Date() },
      });
      return NextResponse.json({ ok: true });
    }

    const log = await prisma.visitorLog.create({
      data: {
        schoolId,
        visitorName: body.visitorName,
        phone: body.phone,
        purpose: body.purpose,
        personToMeet: body.personToMeet,
        type: body.type ?? "VISITOR",
        notes: body.notes,
      },
    });
    return NextResponse.json({ log }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Front desk operation failed" }, { status: 400 });
  }
}
