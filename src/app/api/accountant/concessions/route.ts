import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.ACCOUNTANT, Role.SCHOOL_ADMIN]);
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
