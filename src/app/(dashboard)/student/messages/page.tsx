import { Role } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentMessagesClient } from "@/components/student/StudentMessagesClient";

export default async function StudentMessagesPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { session, schoolId, student, flags } = await getStudentContext();

  const [teachers, directMessages, notices] = await Promise.all([
    prisma.user.findMany({
      where: { schoolId, role: Role.TEACHER, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.directMessage.findMany({
      where: {
        schoolId,
        OR: [{ senderId: session.userId }, { recipientId: session.userId }],
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.notice.findMany({
      where: {
        schoolId,
        audience: { has: Role.STUDENT },
        ...(student ? { OR: [{ targetSectionId: null }, { targetSectionId: student.sectionId }] } : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: 25,
    }),
  ]);

  const teacherNameMap = new Map(teachers.map((t) => [t.id, t.name]));
  const initialTab = params.tab ?? "messages";

  return (
    <StudentMessagesClient
      key={`${session.userId}-${initialTab}`}
      isCollege={flags.institutionType === "COLLEGE"}
      initialTab={initialTab}
      teachers={teachers}
      initialMessages={directMessages.map((m) => ({
        id: m.id,
        subject: m.subject,
        description: m.body,
        status: m.senderId === session.userId ? "SENT" : m.isRead ? "READ" : "NEW",
        counterpart:
          m.senderId === session.userId
            ? `To: ${teacherNameMap.get(m.recipientId) ?? "Staff"}`
            : `From: ${teacherNameMap.get(m.senderId) ?? "Staff"}`,
        createdAt: m.createdAt.toISOString(),
      }))}
      notices={notices.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        publishedAt: n.publishedAt.toISOString(),
      }))}
    />
  );
}
