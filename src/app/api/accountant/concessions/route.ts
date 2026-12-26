import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const { studentId, title, discountType, discountValue, academicYear } = await req.json();

    if (!studentId || !title || !discountValue) {
      return NextResponse.json({ error: "studentId, title, and discountValue required." }, { status: 400 });
    }

    const concession = await prisma.feeConcession.create({
      data: {
        schoolId,
        studentId: String(studentId),
        title: String(title).trim(),
        discountType: discountType === "FIXED" ? "FIXED" : "PERCENTAGE",
        discountValue: Number(discountValue),
        academicYear: String(academicYear || "2026-27"),
        approvedById: session.userId,
      },
    });

    return NextResponse.json({ concession }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to assign concession" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.ACCOUNTANT &&
        session.role !== Role.SCHOOL_ADMIN &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Missing concession id" }, { status: 400 });

    await prisma.feeConcession.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete concession" }, { status: 400 });
  }
}
