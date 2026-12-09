import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { encryptField } from "@/lib/crypto";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "infirmary.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    const record = await prisma.medicalRecord.create({
      data: {
        schoolId,
        studentId: body.studentId,
        symptoms: body.symptoms,
        treatment: body.treatment,
        notesEncrypted: encryptField(body.notes),
        parentNotified: Boolean(body.parentNotified),
        recordedById: session.userId,
      },
    });
    return NextResponse.json({ record }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Medical record creation failed" }, { status: 400 });
  }
}
