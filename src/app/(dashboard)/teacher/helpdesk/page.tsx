import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { HelpdeskClient } from "@/components/modules/HelpdeskClient";

export default async function TeacherHelpdeskPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const tickets = await prisma.helpdeskTicket.findMany({
    where: { schoolId, createdById: session.userId },
    include: { createdBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-slate-900">Campus Helpdesk</h1>
      <HelpdeskClient
        isAdmin={false}
        initialTickets={tickets.map((t) => ({
          id: t.id,
          subject: t.subject,
          description: t.description,
          category: t.category,
          priority: t.priority,
          status: t.status,
          resolutionNote: t.resolutionNote,
          createdByName: t.createdBy.name,
          createdAt: t.createdAt.toISOString().slice(0, 10),
        }))}
      />
    </div>
  );
}
