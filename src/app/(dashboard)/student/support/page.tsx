import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentSupportClient } from "@/components/student/StudentSupportClient";

export default async function StudentSupportPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string }>;
}) {
  const params = await searchParams;
  const { session, schoolId, flags } = await getStudentContext();

  const tickets = await prisma.helpdeskTicket.findMany({
    where: { schoolId, createdById: session.userId },
    orderBy: { createdAt: "desc" },
    take: 25,
  });

  const initialTab = params.tab ?? "tickets";

  return (
    <StudentSupportClient
      key={`${session.userId}-${initialTab}`}
      isCollege={flags.institutionType === "COLLEGE"}
      initialTab={initialTab}
      initialTickets={tickets.map((t) => ({
        id: t.id,
        subject: t.subject,
        category: t.category,
        status: t.status,
        createdAt: t.createdAt.toISOString(),
      }))}
    />
  );
}
