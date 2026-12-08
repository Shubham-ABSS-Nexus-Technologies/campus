import { redirect } from "next/navigation";
import { Role } from "@prisma/client";
import { Building2, Users, GraduationCap, ShieldCheck } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { SchoolOnboardingClient } from "@/components/modules/SchoolOnboardingClient";

export default async function SuperAdminDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const [schools, totalStudents, totalUsers] = await Promise.all([
    prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { students: true, users: true } } },
    }),
    prisma.studentProfile.count(),
    prisma.user.count(),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Platform Control Plane</h1>
        <p className="text-sm text-slate-500">
          Onboard K-12 schools, assign subdomains, and manage SaaS modules.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Schools</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{schools.length}</p>
            </div>
            <Building2 className="h-8 w-8 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Students</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalStudents}</p>
            </div>
            <GraduationCap className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Platform Users</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalUsers}</p>
            </div>
            <Users className="h-8 w-8 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Tenant Isolation</p>
              <p className="text-lg font-bold text-emerald-700 mt-1">Strict (Enforced)</p>
            </div>
            <ShieldCheck className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      <SchoolOnboardingClient initialSchools={schools} />
    </div>
  );
}
