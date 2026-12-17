import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Building2, IndianRupee, ShieldCheck, Users } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getPlanSpec } from "@/lib/plan-limits";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";

export default async function SuperAdminRevenuePage() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const schools = await prisma.school.findMany({
    orderBy: { createdAt: "desc" },
    include: { _count: { select: { students: true } } },
  });

  const paidSchools = schools.filter((s) => s.isActive && s.subscriptionExpiresAt !== null);
  const trialSchools = schools.filter((s) => s.isActive && s.subscriptionExpiresAt === null);
  const estimatedMrr = schools
    .filter((s) => s.isActive)
    .reduce((sum, s) => sum + getPlanSpec(s.subscriptionPlan).priceMonthlyInr, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">SaaS Revenue &amp; Subscriptions</h1>
        <p className="text-sm text-slate-500">Platform MRR, active subscriptions, and tenant seat utilization.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-4">
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Total Schools</p><p className="text-2xl font-bold">{schools.length}</p></div><Building2 className="h-7 w-7 text-indigo-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Active Paid</p><p className="text-2xl font-bold text-emerald-700">{paidSchools.length}</p></div><ShieldCheck className="h-7 w-7 text-emerald-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Trial / Free</p><p className="text-2xl font-bold text-amber-600">{trialSchools.length}</p></div><Users className="h-7 w-7 text-amber-600" /></CardContent></Card>
        <Card><CardContent className="p-5 flex justify-between items-center"><div><p className="text-xs text-slate-500">Estimated MRR</p><p className="text-2xl font-bold text-slate-900">₹{estimatedMrr.toLocaleString("en-IN")}</p></div><IndianRupee className="h-7 w-7 text-red-600" /></CardContent></Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Tenant Subscriptions</CardTitle></CardHeader>
        <CardContent className="divide-y divide-slate-100">
          {schools.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">{s.name}</p>
                <p className="text-xs text-slate-500">{s.slug}.campuscore.website · {s._count.students}/{s.studentCap} students</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="outline">{s.subscriptionPlan}</Badge>
                <Badge variant={s.isActive ? "success" : "danger"}>{s.isActive ? "ACTIVE" : "SUSPENDED"}</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
