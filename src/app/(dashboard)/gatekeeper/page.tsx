import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Bus, Phone } from "lucide-react";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { GatekeeperScannerClient } from "@/components/modules/GatekeeperScannerClient";

export default async function GatekeeperDashboard() {
  const session = await getSession();
  if (
    !session ||
    (session.role !== Role.GATEKEEPER &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "gatepass.verify") &&
      session.activeRoleCode !== "WARDEN")
  ) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const [routes, passes] = await Promise.all([
    prisma.busRoute.findMany({ where: { schoolId }, orderBy: { routeName: "asc" } }),
    prisma.gatePass.findMany({
      where: { schoolId },
      include: { student: { include: { section: { include: { classLevel: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 40,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Gatekeeper Security &amp; Transport</h1>
        <p className="text-sm text-slate-500">
          Scan QR gate passes, issue walk-in visitor passes, approve early exits, and monitor school buses.
        </p>
      </div>

      <GatekeeperScannerClient
        initialPasses={passes.map((p) => ({
          id: p.id,
          passCode: p.passCode,
          type: p.type,
          studentName: p.student ? `${p.student.firstName} ${p.student.lastName}` : p.visitorName ?? "Visitor",
          subLabel: p.student
            ? `${p.student.section.classLevel.name}-${p.student.section.name}`
            : p.visitorPhone ?? "Walk-in Visitor",
          purpose: p.purpose,
          status: p.status,
          validUntil: p.validUntil.toISOString(),
          verifiedAt: p.verifiedAt?.toISOString() ?? null,
        }))}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bus className="h-5 w-5 text-amber-600" />
            Active Bus Routes &amp; Driver Contacts ({routes.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {routes.length === 0 ? (
            <p className="text-sm text-slate-500">No transport routes configured yet.</p>
          ) : (
            routes.map((r) => (
              <div key={r.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 text-sm">
                <div>
                  <p className="font-semibold text-slate-900">{r.routeName}</p>
                  <p className="text-xs text-slate-500">
                    {r.vehicleNumber} · Driver: {r.driverName}
                  </p>
                  {r.currentStop && (
                    <p className="text-[11px] text-indigo-600 font-medium mt-0.5">
                      Last Stop: {r.currentStop} ({r.tripStatus ?? "ON_ROUTE"})
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${r.driverPhone}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Phone className="h-3 w-3" /> {r.driverPhone}
                  </a>
                  <Badge variant={r.isActive ? "success" : "warning"}>{r.isActive ? "Active" : "Paused"}</Badge>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
