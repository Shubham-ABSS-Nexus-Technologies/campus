import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherMessagesClient } from "@/components/teacher/TeacherMessagesClient";

export default async function TeacherMessagesPage() {
  const { session, schoolId, staff } = await getTeacherContext();

  const assignedSectionIds = Array.from(
    new Set([
      ...(staff?.classTeacherOf.map((s) => s.id) ?? []),
      ...(staff?.timetableSlots.map((s) => s.sectionId) ?? []),
    ])
  );

  const [notices, directMessages, users, sections] = await Promise.all([
    prisma.notice.findMany({
      where: { schoolId },
      include: { targetSection: { include: { classLevel: { select: { name: true } } } } },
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
    prisma.section.findMany({
      where: assignedSectionIds.length > 0 ? { schoolId, id: { in: assignedSectionIds } } : { schoolId },
      include: { classLevel: true },
      orderBy: [{ classLevel: { displayOrder: "asc" } }, { name: "asc" }],
    }),
  ]);

  const userMap = new Map(users.map((u) => [u.id, `${u.name} (${u.role})`]));

  return (
    <TeacherMessagesClient
      sections={sections.map((s) => ({
        id: s.id,
        label: `${s.classLevel.name} - ${s.name}`,
      }))}
      initialNotices={notices.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        audience: n.audience,
        targetSectionLabel: n.targetSection
          ? `${n.targetSection.classLevel.name} - ${n.targetSection.name}`
          : null,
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
