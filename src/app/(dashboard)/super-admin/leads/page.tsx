import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuperAdminLeadsClient } from "@/components/modules/SuperAdminLeadsClient";

export default async function SuperAdminLeadsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const leads = await prisma.demoLead.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Demo Lead CRM</h1>
        <p className="text-sm text-slate-500">
          Track inbound school demo requests and convert qualified leads into live tenant schools in 1 click.
        </p>
      </div>
      <SuperAdminLeadsClient
        initialLeads={leads.map((l) => ({
          id: l.id,
          schoolName: l.schoolName,
          contactName: l.contactName,
          designation: l.designation,
          phone: l.phone,
          email: l.email,
          city: l.city,
          board: l.board,
          studentCount: l.studentCount,
          status: l.status,
          notes: l.notes ?? "",
          createdAt: l.createdAt.toISOString().slice(0, 10),
        }))}
      />
    </div>
  );
}
