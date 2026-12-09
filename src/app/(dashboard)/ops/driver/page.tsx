import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { DriverClient } from "@/components/modules/DriverClient";

export default async function DriverPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "transport.drive")) {
    redirect("/login");
  }
  const schoolId = assertTenantId(session.schoolId);

  const routes = await prisma.busRoute.findMany({
    where: { schoolId, isActive: true },
    include: { students: { include: { student: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Driver Trip &amp; Stop Checklist</h1>
        <p className="text-sm text-slate-500">Start/End daily bus trips and check off student pickup stops.</p>
      </div>
      <DriverClient
        routes={routes.map((r) => ({
          id: r.id,
          routeName: r.routeName,
          vehicleNumber: r.vehicleNumber,
          driverName: r.driverName,
          stops: Array.isArray(r.stops) ? (r.stops as Array<{ name: string; pickupTime: string; dropTime: string }>) : [],
          studentCount: r.students.length,
          tripStatus: r.tripStatus,
          currentStop: r.currentStop,
          latitude: r.latitude ? Number(r.latitude) : null,
          longitude: r.longitude ? Number(r.longitude) : null,
        }))}
      />
    </div>
  );
}
