import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { HelpdeskClient } from "@/components/modules/HelpdeskClient";

export default async function AdminHelpdeskPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const tickets = await prisma.helpdeskTicket.findMany({
    where: { schoolId },
    include: { createdBy: { select: { name: true } } },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Campus Helpdesk &amp; Grievance Box</h1>
        <p className="text-sm text-slate-500">Review and resolve tickets raised by parents, students, and teachers.</p>
      </div>
      <HelpdeskClient
        isAdmin={true}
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
