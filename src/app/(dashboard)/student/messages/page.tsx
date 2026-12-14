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
  const { session, schoolId, flags } = await getStudentContext();

  const [teachers, messages, notices] = await Promise.all([
    prisma.user.findMany({
      where: { schoolId, role: Role.TEACHER, isActive: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.helpdeskTicket.findMany({
      where: { schoolId, createdById: session.userId, category: "TEACHER_MESSAGE" },
      orderBy: { createdAt: "desc" },
      take: 20,
    }),
    prisma.notice.findMany({
      where: { schoolId },
      orderBy: { publishedAt: "desc" },
      take: 25,
    }),
  ]);

  const initialTab = params.tab ?? "messages";

  return (
    <StudentMessagesClient
      key={`${session.userId}-${initialTab}`}
      isCollege={flags.institutionType === "COLLEGE"}
      initialTab={initialTab}
      teachers={teachers}
      initialMessages={messages.map((m) => ({
        id: m.id,
        subject: m.subject,
        description: m.description,
        status: m.status,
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
