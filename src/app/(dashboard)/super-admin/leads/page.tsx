import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { SuperAdminLeadsClient } from "@/components/modules/SuperAdminLeadsClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminLeadsPage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const [leads, jobs] = await Promise.all([
    prisma.demoLead.findMany({
      where: { NOT: { designation: "Live Sandbox Visitor" } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.jobPosting.findMany({
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Free Demo Leads &amp; Careers CRM</h1>
        <p className="text-sm text-slate-500">
          Inbound Book Free Demo requests from campuscore.website/book-demo (stored separately from Live Sandbox Unlocks), tenant conversion, and Careers jobs.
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
          createdAt: new Date(l.createdAt).toLocaleString("en-IN", {
            timeZone: "Asia/Kolkata",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
          }),
        }))}
        initialJobs={jobs.map((j) => ({
          id: j.id,
          title: j.title,
          org: j.org,
          location: j.location,
          jobType: j.jobType,
          summary: j.summary,
          isActive: j.isActive,
        }))}
      />
    </div>
  );
}
