import { NextRequest, NextResponse } from "next/server";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { encryptField } from "@/lib/crypto";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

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

    if (body.parentNotified) {
      try {
        const stu = await prisma.studentProfile.findFirst({
          where: { id: body.studentId, schoolId },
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
            bodyText: `${stu.school.name} Infirmary Alert: ${stu.firstName} visited for "${body.symptoms}". Treatment: ${body.treatment}.`,
            schoolWhatsappEnabled: stu.school.whatsappEnabled,
          });
        }
      } catch {
        // non-blocking
      }
    }

    return NextResponse.json({ record }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Medical record creation failed" }, { status: 400 });
  }
}
