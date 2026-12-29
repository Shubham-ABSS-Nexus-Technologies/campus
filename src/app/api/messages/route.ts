import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { escapeHtml } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const { recipientId, subject, body, studentId } = await req.json();

    if (!recipientId || !subject || !body) {
      return NextResponse.json({ error: "recipientId, subject, and body are required." }, { status: 400 });
    }

    const recipient = await prisma.user.findFirst({
      where: { id: String(recipientId), schoolId, isActive: true },
      select: { id: true, email: true, name: true, role: true },
    });
    if (!recipient) {
      return NextResponse.json({ error: "Recipient not found in your institution." }, { status: 404 });
    }

    if (
      (session.role === Role.STUDENT || session.role === Role.PARENT) &&
      recipient.role !== Role.TEACHER &&
      recipient.role !== Role.SCHOOL_ADMIN
    ) {
      return NextResponse.json(
        { error: "Forbidden: Students and Parents can only message Teachers or School Admin." },
        { status: 403 }
      );
    }

    const cleanSubject = String(subject).trim().slice(0, 200);
    const cleanBody = String(body).trim().slice(0, 3000);

    const message = await prisma.directMessage.create({
      data: {
        schoolId,
        senderId: session.userId,
        recipientId: recipient.id,
        studentId: studentId ? String(studentId) : null,
        subject: cleanSubject,
        body: cleanBody,
      },
    });

    void sendEmail({
      to: recipient.email,
      subject: `New CampusCore Message: ${cleanSubject}`,
      html: `<p>Hello <strong>${escapeHtml(recipient.name)}</strong>,</p><p>You have received a new message from <strong>${escapeHtml(session.name)}</strong>:</p><blockquote style="border-left:3px solid #dc2626;padding-left:12px;color:#334155;">${escapeHtml(cleanBody)}</blockquote>`,
    });

    return NextResponse.json({ message }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to send message" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const { id } = await req.json();
    await prisma.directMessage.updateMany({
      where: { id: String(id), schoolId, recipientId: session.userId },
      data: { isRead: true },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to mark read" }, { status: 400 });
  }
}
