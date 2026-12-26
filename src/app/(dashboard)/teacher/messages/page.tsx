import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherMessagesClient } from "@/components/teacher/TeacherMessagesClient";

export default async function TeacherMessagesPage() {
  const { session, schoolId } = await getTeacherContext();

  const [notices, directMessages, users] = await Promise.all([
    prisma.notice.findMany({
      where: { schoolId },
      orderBy: { publishedAt: "desc" },
      take: 25,
    }),
    prisma.directMessage.findMany({
      where: { schoolId, recipientId: session.userId },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
    prisma.user.findMany({
      where: { schoolId },
      select: { id: true, name: true, role: true },
    }),
  ]);

  const userMap = new Map(users.map((u) => [u.id, `${u.name} (${u.role})`]));

  return (
    <TeacherMessagesClient
      initialNotices={notices.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        publishedAt: n.publishedAt.toISOString(),
      }))}
      inboxMessages={directMessages.map((m) => ({
        id: m.id,
        senderLabel: userMap.get(m.senderId) ?? "Student / Parent",
        subject: m.subject,
        body: m.body,
        isRead: m.isRead,
        createdAt: m.createdAt.toISOString(),
      }))}
    />
  );
}
