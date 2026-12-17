import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";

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
      select: { id: true, email: true, name: true },
    });
    if (!recipient) {
      return NextResponse.json({ error: "Recipient not found in your institution." }, { status: 404 });
    }

    const message = await prisma.directMessage.create({
      data: {
        schoolId,
        senderId: session.userId,
        recipientId: recipient.id,
        studentId: studentId ? String(studentId) : null,
        subject: String(subject).trim(),
        body: String(body).trim(),
      },
    });

    void sendEmail({
      to: recipient.email,
      subject: `New CampusCore Message: ${subject}`,
      html: `<p>Hello <strong>${recipient.name}</strong>,</p><p>You have received a new message from <strong>${session.name}</strong>:</p><blockquote style="border-left:3px solid #dc2626;padding-left:12px;color:#334155;">${body}</blockquote>`,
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
