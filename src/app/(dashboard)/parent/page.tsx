import Link from "next/link";
import { DayOfWeek, Role } from "@prisma/client";
import {
  CheckSquare,
  Bus,
  MapPin,
  Calendar,
  BookOpen,
  CreditCard,
  Megaphone,
  User,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getParentContext } from "@/lib/parent-context";
import { ChildSwitcher } from "@/components/parent/ChildSwitcher";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";

const DAY_MAP = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export default async function ParentDashboard() {
  const { schoolId, children, activeChild, flags } = await getParentContext();
  const isCollege = flags.institutionType === "COLLEGE";
  const todayDow = DAY_MAP[new Date().getDay()];

  const [attGroups, attendance, slots, homeworks, invoices, notices, activeChildHostel, busRoutes] = await Promise.all([
    activeChild
      ? prisma.attendanceRecord.groupBy({
          by: ["status"],
          where: { schoolId, studentId: activeChild.id },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    activeChild
      ? prisma.attendanceRecord.findMany({
          where: { schoolId, studentId: activeChild.id },
          orderBy: { date: "desc" },
          take: 14,
        })
      : [],
    activeChild && todayDow !== "SUNDAY"
      ? prisma.timetableSlot.findMany({
          where: { schoolId, sectionId: activeChild.sectionId, dayOfWeek: todayDow as DayOfWeek },
          include: { subject: true },
          orderBy: { periodNumber: "asc" },
        })
      : Promise.resolve([]),
    activeChild
      ? prisma.homework.findMany({
          where: { schoolId, sectionId: activeChild.sectionId },
          include: { subject: true },
          orderBy: { dueDate: "asc" },
          take: 4,
        })
      : [],
    activeChild
      ? prisma.feeInvoice.findMany({
          where: { schoolId, studentId: activeChild.id, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
        })
      : [],
    prisma.notice.findMany({
      where: {
        schoolId,
        audience: { has: Role.PARENT },
        ...(activeChild
          ? { OR: [{ targetSectionId: null }, { targetSectionId: activeChild.sectionId }] }
          : {}),
      },
      orderBy: { publishedAt: "desc" },
      take: 4,
    }),
    activeChild
      ? prisma.hostelAllocation.count({ where: { schoolId, studentId: activeChild.id } })
      : Promise.resolve(0),
    activeChild?.transport?.route
      ? Promise.resolve([activeChild.transport.route])
      : prisma.busRoute.findMany({ where: { schoolId, isActive: true } }),
  ]);

  let totalDays = 0;
  let presentDays = 0;
  for (const g of attGroups) {
    totalDays += g._count._all;
    if (g.status === "PRESENT" || g.status === "LATE") {
      presentDays += g._count._all;
    }
  }
  const attendancePct = totalDays > 0 ? Math.round((presentDays / totalDays) * 100) : null;
  const isHostelResident = activeChildHostel > 0;
  const pendingFee = invoices.reduce(
    (s, inv) => s + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
    0
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Parent Portal</h1>
          <p className="text-sm text-slate-500">
            Monitor attendance, academics, exams, fees, and live bus tracking.
          </p>
        </div>
        <Link
          href="/parent/profile"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <User className="h-3.5 w-3.5 text-red-600" /> Parent Profile
        </Link>
      </div>

      <ChildSwitcher
        activeChildId={activeChild?.id ?? null}
        childrenList={children.map(({ student }) => ({
          id: student.id,
          name: `${student.firstName} ${student.lastName}`,
          classLabel: `${student.section.classLevel.name}-${student.section.name}`,
          rollNumber: student.rollNumber,
        }))}
      />

      {/* Active Child KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Ward Attendance</p>
              <p className={`text-2xl font-bold mt-1 ${attendancePct !== null && attendancePct < 75 ? "text-red-600" : "text-emerald-700"}`}>
                {attendancePct !== null ? `${attendancePct}%` : "No Data"}
              </p>
              <p className="text-xs text-slate-400">
                {totalDays > 0 ? `${presentDays}/${totalDays} days` : "Not marked yet"}
              </p>
            </div>
            <CheckSquare className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Today&apos;s Classes</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{slots.length}</p>
              <Link href="/parent/academics" className="text-xs font-semibold text-red-600 hover:underline">
                Timetable →
              </Link>
            </div>
            <Calendar className="h-8 w-8 text-red-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">
                {isCollege ? "Active Assignments" : "Pending Homework"}
              </p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{homeworks.length}</p>
              <Link href="/parent/academics?tab=homework" className="text-xs font-semibold text-red-600 hover:underline">
                View Tasks →
              </Link>
            </div>
            <BookOpen className="h-8 w-8 text-amber-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Fee Dues</p>
              <p className="text-2xl font-bold text-red-600 mt-1">₹{pendingFee.toLocaleString("en-IN")}</p>
              <Link href="/parent/fees" className="text-xs font-semibold text-red-600 hover:underline">
                Pay / Receipts →
              </Link>
            </div>
            <CreditCard className="h-8 w-8 text-red-600" />
          </CardContent>
        </Card>
      </div>

      {/* Attendance Log + Notices */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckSquare className="h-4 w-4 text-emerald-600" />
              Recent Attendance
            </CardTitle>
            <Link href="/parent/academics?tab=attendance" className="text-xs font-semibold text-red-600 hover:underline">
              Full Log →
            </Link>
          </CardHeader>
          <CardContent>
            {attendance.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {attendance.slice(0, 14).map((a) => (
                  <Badge
                    key={a.id}
                    variant={a.status === "PRESENT" ? "success" : a.status === "LATE" ? "warning" : "danger"}
                  >
                    {new Date(a.date).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}: {a.status}
                  </Badge>
                ))}
              </div>
            ) : (
              <p className="text-sm text-slate-500">No attendance records yet.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Megaphone className="h-4 w-4 text-red-600" />
              Recent School Circulars
            </CardTitle>
            <Link href="/parent/notices" className="text-xs font-semibold text-red-600 hover:underline">
              All Notices →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {notices.length > 0 ? (
              notices.map((n) => (
                <div key={n.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                  <p className="font-bold text-slate-900">{n.title}</p>
                  <p className="text-slate-600 mt-0.5 line-clamp-2">{n.content}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No notices posted yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Bus GPS Tracking */}
      {flags.hasTransport && !isHostelResident && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bus className="h-5 w-5 text-amber-600" />
              {activeChild?.transport?.route ? "Assigned School Bus & Live GPS" : "Live School Bus GPS Tracker"}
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
                      href={`https://maps.google.com/?q=${r.latitude},${r.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline"
                    >
                      <MapPin className="h-3.5 w-3.5" /> Map
                    </a>
                  )}
                </div>
              </div>
            ))}
            {busRoutes.length === 0 && (
              <p className="text-sm text-slate-500">No active bus routes configured yet.</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
