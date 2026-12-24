import { redirect } from "next/navigation";
import Link from "next/link";
import { Role } from "@prisma/client";
import { Building2, Users, GraduationCap, ShieldCheck, ArrowRight } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { Card, CardContent } from "@/components/ui/primitives";
import { SchoolOnboardingClient } from "@/components/modules/SchoolOnboardingClient";

export default async function SuperAdminDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const [schools, totalStudents, totalUsers, platformBrand] = await Promise.all([
    prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { students: true, users: true } } },
    }),
    prisma.studentProfile.count(),
    prisma.user.count(),
    getCachedPlatformBranding(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{platformBrand.platformName}</h1>
          <p className="text-sm text-slate-500">
            Onboard K-12 schools, assign subdomains, and manage SaaS modules.
          </p>
        </div>
        <Link
          href="/super-admin/settings"
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Platform Logo &amp; Login BG
        </Link>
      </div>

      {/* Platform Branding Banner */}
      <Card className="border-slate-200/90">
        <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-1.5 shadow-xs">
              {platformBrand.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={platformBrand.logoUrl} alt={platformBrand.platformName} className="h-full w-full rounded-full object-contain" />
              ) : (
                <ShieldCheck className="h-7 w-7 text-rose-700" />
              )}
            </div>
            {platformBrand.loginBgUrl && (
              <div className="hidden sm:block h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={platformBrand.loginBgUrl} alt="Platform Login Background" className="h-full w-full object-cover" />
              </div>
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-slate-900 truncate">{platformBrand.platformName}</p>
                <span
                  className="inline-block h-3 w-3 rounded-full border border-slate-300"
                  style={{ backgroundColor: platformBrand.primaryColor || "#dc2626" }}
                />
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                  {platformBrand.loginBgUrl ? "Platform Login BG Active" : "Default Login Background"}
                </span>
              </div>
              <p className="text-xs text-slate-500 truncate">
                Customize the Super Admin logo &amp; background image shown on admin.campuscore.website/login.
              </p>
            </div>
          </div>
          <Link
            href="/super-admin/settings"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
          >
            Edit Logo &amp; Login BG <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardContent>
      </Card>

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
