import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { encryptField } from "@/lib/crypto";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

async function notifyParentIfPossible(schoolId: string, studentId: string, symptoms: string, treatment: string) {
  try {
    const stu = await prisma.studentProfile.findFirst({
      where: { id: studentId, schoolId },
      include: {
        school: { select: { name: true, whatsappEnabled: true } },
        parents: { include: { parent: { include: { user: { select: { phone: true } } } } }, take: 1 },
      },
    });
    const phone = stu?.parents[0]?.parent.user.phone;
    if (stu && phone) {
      void sendWhatsAppMessage({
        toPhone: phone,
        templateName: "infirmary_alert",
        bodyText: `${stu.school.name} Infirmary Alert: ${stu.firstName} visited for "${symptoms}". Treatment: ${treatment}.`,
        schoolWhatsappEnabled: stu.school.whatsappEnabled,
      });
      return true;
    }
  } catch {
    // non-blocking
  }
  return false;
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "infirmary.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (!body.studentId || !body.symptoms || !body.treatment) {
      return NextResponse.json({ error: "Student, symptoms, and treatment are required." }, { status: 400 });
    }

    const record = await prisma.medicalRecord.create({
      data: {
        schoolId,
        studentId: String(body.studentId),
        symptoms: String(body.symptoms).trim(),
        treatment: String(body.treatment).trim(),
        notesEncrypted: body.notes ? encryptField(String(body.notes)) : null,
        parentNotified: Boolean(body.parentNotified),
        recordedById: session.userId,
      },
    });

    if (body.parentNotified) {
      await notifyParentIfPossible(schoolId, record.studentId, record.symptoms, record.treatment);
    }

    return NextResponse.json({ record }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Medical record creation failed" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "infirmary.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();
    const id = String(body.id ?? "");
    const existing = await prisma.medicalRecord.findFirst({ where: { id, schoolId } });
    if (!existing) return NextResponse.json({ error: "Medical record not found" }, { status: 404 });

    if (body.action === "NOTIFY_PARENT") {
      await prisma.medicalRecord.update({
        where: { id: existing.id },
        data: { parentNotified: true },
      });
      await notifyParentIfPossible(schoolId, existing.studentId, existing.symptoms, existing.treatment);
      return NextResponse.json({ ok: true, parentNotified: true });
    }

    const updated = await prisma.medicalRecord.update({
      where: { id: existing.id },
      data: {
        ...(body.symptoms ? { symptoms: String(body.symptoms).trim() } : {}),
        ...(body.treatment ? { treatment: String(body.treatment).trim() } : {}),
        ...(body.notes !== undefined
          ? { notesEncrypted: body.notes ? encryptField(String(body.notes)) : null }
          : {}),
        ...(body.parentNotified !== undefined ? { parentNotified: Boolean(body.parentNotified) } : {}),
      },
    });
    return NextResponse.json({ record: updated });
  } catch {
    return NextResponse.json({ error: "Failed to update medical record" }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "infirmary.view")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const id = req.nextUrl.searchParams.get("id") ?? "";
    if (!id) return NextResponse.json({ error: "Missing record id" }, { status: 400 });

    await prisma.medicalRecord.deleteMany({ where: { id, schoolId } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to delete medical record" }, { status: 400 });
  }
}
