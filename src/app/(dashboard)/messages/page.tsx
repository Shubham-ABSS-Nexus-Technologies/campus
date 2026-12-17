import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { MessagesInboxClient } from "@/components/modules/MessagesInboxClient";

export default async function DirectMessagesPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [users, messages] = await Promise.all([
    prisma.user.findMany({
      where: { schoolId, isActive: true, id: { not: session.userId } },
      select: { id: true, name: true, role: true },
      orderBy: { name: "asc" },
      take: 100,
    }),
    prisma.directMessage.findMany({
      where: {
        schoolId,
        OR: [{ senderId: session.userId }, { recipientId: session.userId }],
      },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  const userMap = new Map(users.map((u) => [u.id, u.name]));
  userMap.set(session.userId, session.name);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Direct Messages</h1>
        <p className="text-sm text-slate-500">Secure parent-teacher-admin communication within your campus.</p>
      </div>
      <MessagesInboxClient
        recipients={users}
        initialMessages={messages.map((m) => ({
          id: m.id,
          senderName: userMap.get(m.senderId) ?? "User",
          recipientName: userMap.get(m.recipientId) ?? "User",
          subject: m.subject,
          body: m.body,
          isRead: m.isRead,
          isIncoming: m.recipientId === session.userId,
          createdAt: m.createdAt.toISOString(),
        }))}
      />
    </div>
  );
}
