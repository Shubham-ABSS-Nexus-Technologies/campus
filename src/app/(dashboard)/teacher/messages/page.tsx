import { prisma } from "@/lib/prisma";
import { getTeacherContext } from "@/lib/teacher-context";
import { TeacherMessagesClient } from "@/components/teacher/TeacherMessagesClient";

export default async function TeacherMessagesPage() {
  const { schoolId } = await getTeacherContext();

  const notices = await prisma.notice.findMany({
    where: { schoolId },
    orderBy: { publishedAt: "desc" },
    take: 25,
  });

  return (
    <TeacherMessagesClient
      initialNotices={notices.map((n) => ({
        id: n.id,
        title: n.title,
        content: n.content,
        publishedAt: n.publishedAt.toISOString(),
      }))}
    />
  );
}
