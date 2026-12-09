import { redirect } from "next/navigation";
import { Building2, Users, IndianRupee, CheckSquare } from "lucide-react";
import { getSession, hasActivePermission } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export default async function GroupOverviewPage() {
  const session = await getSession();
  if (!session || !hasActivePermission(session, "org.overview")) {
    redirect("/login");
  }

  const orgId = session.organizationId;
  const branches = await prisma.school.findMany({
    where: orgId ? { organizationId: orgId } : { id: session.schoolId ?? undefined },
    include: {
      _count: { select: { students: true, staffProfiles: true } },
      feePayments: { where: { status: "SUCCESS" }, select: { amount: true } },
      attendanceRecords: {
        where: {
          date: {
            gte: new Date(new Date().setHours(0, 0, 0, 0)),
          },
          status: "PRESENT",
        },
        select: { id: true },
      },
    },
    orderBy: { name: "asc" },
  });

  const totalStudents = branches.reduce((s, b) => s + b._count.students, 0);
  const totalRevenue = branches.reduce(
    (s, b) => s + b.feePayments.reduce((pSum, p) => pSum + Number(p.amount), 0),
    0
  );
  const totalPresent = branches.reduce((s, b) => s + b.attendanceRecords.length, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Group Leadership Overview</h1>
        <p className="text-sm text-slate-500">
          Consolidated cross-branch KPIs across all schools in your education group.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Total Branches</p><p className="text-2xl font-bold">{branches.length}</p></div><Building2 className="h-7 w-7 text-blue-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Group Enrollment</p><p className="text-2xl font-bold">{totalStudents}</p></div><Users className="h-7 w-7 text-indigo-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Consolidated Revenue</p><p className="text-2xl font-bold text-emerald-700">{formatCurrencyINR(totalRevenue)}</p></div><IndianRupee className="h-7 w-7 text-emerald-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Present Today</p><p className="text-2xl font-bold">{totalPresent}</p></div><CheckSquare className="h-7 w-7 text-amber-600" /></CardContent></Card>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {branches.map((b) => {
          const rev = b.feePayments.reduce((s, p) => s + Number(p.amount), 0);
          return (
            <Card key={b.id}>
              <CardHeader>
                <div>
                  <CardTitle>{b.name}</CardTitle>
                  <p className="text-xs text-slate-500">{b.city ?? "Main Campus"} · {b.board}</p>
                </div>
                <Badge variant={b.isActive ? "success" : "danger"}>{b.isActive ? "Active" : "Suspended"}</Badge>
              </CardHeader>
              <CardContent className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg bg-slate-50 p-3"><span className="text-slate-500">Students</span><p className="text-base font-bold">{b._count.students}</p></div>
                <div className="rounded-lg bg-slate-50 p-3"><span className="text-slate-500">Staff</span><p className="text-base font-bold">{b._count.staffProfiles}</p></div>
                <div className="rounded-lg bg-slate-50 p-3"><span className="text-slate-500">Fee Rev.</span><p className="text-base font-bold text-emerald-700">{formatCurrencyINR(rev)}</p></div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
