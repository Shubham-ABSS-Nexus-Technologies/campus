import { prisma } from "@/lib/prisma";
import { getStudentContext } from "@/lib/student-context";
import { StudentSupportClient } from "@/components/student/StudentSupportClient";

export default async function StudentSupportPage() {
  const { session, schoolId, flags } = await getStudentContext();

  const tickets = await prisma.helpdeskTicket.findMany({
    where: { schoolId, createdById: session.userId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <StudentSupportClient
      isCollege={flags.institutionType === "COLLEGE"}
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
