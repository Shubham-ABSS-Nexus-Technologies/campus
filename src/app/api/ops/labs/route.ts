import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "lab.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "ADD_ASSET") {
      const asset = await prisma.labAsset.create({
        data: {
          schoolId,
          labName: body.labName,
          itemName: body.itemName,
          quantity: Number(body.quantity) || 1,
          condition: body.condition ?? "GOOD",
        },
      });
      return NextResponse.json({ asset }, { status: 201 });
    }

    if (body.action === "BOOK_SLOT") {
      const booking = await prisma.labBooking.create({
        data: {
          schoolId,
          labName: body.labName,
          className: body.className,
          teacherName: body.teacherName,
          slotDate: new Date(body.slotDate),
          slotTime: body.slotTime,
          topic: body.topic,
        },
      });
      return NextResponse.json({ booking }, { status: 201 });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Lab operation failed" }, { status: 400 });
  }
}
