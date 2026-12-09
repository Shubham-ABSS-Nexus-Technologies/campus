import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Users, CheckSquare, Bus, MapPin } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

export default async function ParentDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.PARENT) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const [parent, busRoutes] = await Promise.all([
    prisma.parentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      include: {
        children: {
          include: {
            student: {
              include: {
                section: { include: { classLevel: true } },
                attendanceRecords: { orderBy: { date: "desc" }, take: 5 },
              },
            },
          },
        },
      },
    }),
    prisma.busRoute.findMany({ where: { schoolId, isActive: true } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Parent Portal</h1>
        <p className="text-sm text-slate-500">Track your ward&apos;s daily attendance, fees, and report cards.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {parent?.children.map(({ student }) => (
          <Card key={student.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-600" />
                {student.firstName} {student.lastName}
              </CardTitle>
              <Badge variant="outline">
                {student.section.classLevel.name} - {student.section.name}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-slate-500">
                Admission #{student.admissionNumber} · Roll #{student.rollNumber}
              </p>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-700 flex items-center gap-1">
                  <CheckSquare className="h-3.5 w-3.5 text-emerald-600" /> Recent Attendance
                </p>
                {student.attendanceRecords.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {student.attendanceRecords.map((a) => (
                      <Badge
                        key={a.id}
                        variant={a.status === "PRESENT" ? "success" : a.status === "LATE" ? "warning" : "danger"}
                      >
                        {new Date(a.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}: {a.status}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400">No attendance records yet.</p>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Live Bus GPS Tracking */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bus className="h-5 w-5 text-amber-600" />
            Live School Bus GPS Tracker
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {busRoutes.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{r.routeName} ({r.vehicleNumber})</p>
                <p className="text-xs text-slate-500">
                  Current Stop: {r.currentStop ?? "Campus"} · Speed: {r.speed ?? 0} km/h
                  {r.gpsUpdatedAt ? ` · Updated ${new Date(r.gpsUpdatedAt).toLocaleTimeString("en-IN")}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={r.tripStatus === "IN_TRANSIT" ? "success" : "outline"}>{r.tripStatus}</Badge>
                {r.latitude && r.longitude && (
                  <a
                    href={`https://maps.google.com/?q=${Number(r.latitude)},${Number(r.longitude)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                  >
                    <MapPin className="h-3.5 w-3.5" /> View on Map
                  </a>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
