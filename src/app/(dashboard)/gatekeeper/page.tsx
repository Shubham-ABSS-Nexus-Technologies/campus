import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Bus } from "lucide-react";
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
    prisma.busRoute.findMany({ where: { schoolId } }),
    prisma.gatePass.findMany({
      where: { schoolId },
      include: { student: { include: { section: { include: { classLevel: true } } } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Gatekeeper &amp; Transport</h1>
        <p className="text-sm text-slate-500">Verify QR gate passes and monitor active school bus routes.</p>
      </div>

      <GatekeeperScannerClient
        initialPasses={passes.map((p) => ({
          id: p.id,
          passCode: p.passCode,
          studentName: p.student ? `${p.student.firstName} ${p.student.lastName}` : p.visitorName ?? "Visitor",
          purpose: p.purpose,
          status: p.status,
        }))}
      />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bus className="h-5 w-5 text-amber-600" />
            Active Bus Routes ({routes.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {routes.map((r) => (
            <div key={r.id} className="flex items-center justify-between border-b border-slate-100 pb-2 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{r.routeName}</p>
                <p className="text-xs text-slate-500">{r.vehicleNumber} · Driver: {r.driverName} ({r.driverPhone})</p>
              </div>
              <Badge variant="success">Active</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
