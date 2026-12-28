import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { FrontDeskClient } from "@/components/modules/FrontDeskClient";

export default async function FrontDeskPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "frontdesk.manage")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [school, logs] = await Promise.all([
    prisma.school.findUnique({ where: { id: schoolId }, select: { name: true, city: true } }),
    prisma.visitorLog.findMany({
      where: { schoolId },
      orderBy: { checkInAt: "desc" },
      take: 150,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Front Desk &amp; Visitor Register</h1>
        <p className="text-sm text-slate-500">
          Log campus visitors, walk-in or call enquiries, print visitor badges, and track check-out times.
        </p>
      </div>
      <FrontDeskClient
        schoolName={school?.name ?? "CampusCore School"}
        initialLogs={logs.map((l) => ({
          id: l.id,
          visitorName: l.visitorName,
          phone: l.phone,
          purpose: l.purpose,
          personToMeet: l.personToMeet,
          type: l.type,
          notes: l.notes ?? "",
          checkInAt: l.checkInAt.toISOString(),
          checkOutAt: l.checkOutAt?.toISOString() ?? null,
        }))}
      />
    </div>
  );
}
