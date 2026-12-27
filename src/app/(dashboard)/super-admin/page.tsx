import { redirect } from "next/navigation";
import Link from "next/link";
import { Role } from "@prisma/client";
import { Building2, Users, GraduationCap, ShieldCheck, ArrowRight, UserPlus } from "lucide-react";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getCachedPlatformBranding } from "@/lib/tenant-cache";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/primitives";
import { SchoolOnboardingClient } from "@/components/modules/SchoolOnboardingClient";

export const dynamic = "force-dynamic";

export default async function SuperAdminDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.SUPER_ADMIN) redirect("/login");

  const [schools, totalStudents, totalUsers, totalLeads, recentLeads, platformBrand] = await Promise.all([
    prisma.school.findMany({
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { students: true, users: true } } },
    }),
    prisma.studentProfile.count(),
    prisma.user.count(),
    prisma.demoLead.count(),
    prisma.demoLead.findMany({
      orderBy: { createdAt: "desc" },
      take: 6,
    }),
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
        <Link href="/super-admin/leads" className="block">
          <Card className="hover:border-red-300 transition-colors">
            <CardContent className="p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-slate-500">Demo &amp; Sandbox Leads</p>
                <p className="text-2xl font-bold text-slate-900 mt-1">{totalLeads}</p>
              </div>
              <UserPlus className="h-8 w-8 text-red-600" />
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Recent Live Demo & Free Demo Submissions */}
      <Card>
        <CardHeader className="flex-wrap gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <UserPlus className="h-4 w-4 text-red-600" />
            Recent Live Demo &amp; Free Demo Submissions ({totalLeads})
          </CardTitle>
          <Link
            href="/super-admin/leads"
            className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline ml-auto"
          >
            Open Demo Lead CRM <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>
        <CardContent>
          {recentLeads.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">
              No Live Demo or Free Demo submissions recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentLeads.map((l) => {
                const isLiveSandbox =
                  l.designation === "Live Sandbox Visitor" ||
                  l.email.endsWith("@demo-visitor.campuscore.website");
                return (
                  <div
                    key={l.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-slate-900">{l.schoolName}</span>
                        <Badge variant={isLiveSandbox ? "warning" : "default"}>
                          {isLiveSandbox ? "Live Demo Unlock" : "Free Demo Request"}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {l.contactName} · {l.phone}
                        {!l.email.endsWith("@demo-visitor.campuscore.website") &&
                        !l.email.endsWith("@lead.campuscore.website")
                          ? ` · ${l.email}`
                          : ""}
                      </p>
                    </div>
                    <div className="text-right text-xs text-slate-500">
                      <Badge variant="outline">{l.status}</Badge>
                      <p className="mt-1">
                        {new Date(l.createdAt).toLocaleString("en-IN", {
                          timeZone: "Asia/Kolkata",
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <SchoolOnboardingClient initialSchools={schools} />
    </div>
  );
}
