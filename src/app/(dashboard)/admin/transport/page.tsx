import { redirect } from "next/navigation";
import { getSession, hasActivePermission } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { AdminTransportClient } from "@/components/modules/AdminTransportClient";
import { BulkExcelImport } from "@/components/school/BulkExcelImport";

export default async function AdminTransportPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "transport.manage")) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [routes, students, assignments] = await Promise.all([
    prisma.busRoute.findMany({ where: { schoolId }, orderBy: { routeName: "asc" } }),
    prisma.studentProfile.findMany({
      where: { schoolId, status: "ACTIVE" },
      include: {
        section: { include: { classLevel: true } },
        hostelAllocations: { select: { id: true }, take: 1 },
      },
      orderBy: { firstName: "asc" },
    }),
    prisma.studentTransport.findMany({
      where: { schoolId },
      include: { student: true, route: true },
      orderBy: { stopName: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Transport &amp; Bus Route Manager</h1>
          <p className="text-sm text-slate-500">
            Manage school buses, monthly transport fees, drivers, and student allocations (Hostel residents are automatically excluded).
          </p>
        </div>
        <BulkExcelImport type="transport" />
      </div>
      <AdminTransportClient
        routes={routes.map((r) => ({
          id: r.id,
          routeName: r.routeName,
          vehicleNumber: r.vehicleNumber,
          driverName: r.driverName,
          driverPhone: r.driverPhone,
          monthlyFee: Number(r.monthlyFee),
          tripStatus: r.tripStatus,
          currentStop: r.currentStop,
          latitude: r.latitude ? Number(r.latitude) : null,
          longitude: r.longitude ? Number(r.longitude) : null,
        }))}
        students={students.map((s) => ({
          id: s.id,
          label: `${s.firstName} ${s.lastName} (${s.section.classLevel.name}-${s.section.name}) · ${s.admissionNumber}`,
          isHostelResident: s.hostelAllocations.length > 0,
        }))}
        assignments={assignments.map((a) => ({
          id: a.id,
          studentName: `${a.student.firstName} ${a.student.lastName}`,
          routeName: a.route.routeName,
          stopName: a.stopName,
          pickupTime: a.pickupTime,
          monthlyFee: Number(a.monthlyFee ?? a.route.monthlyFee),
        }))}
      />
    </div>
  );
}
