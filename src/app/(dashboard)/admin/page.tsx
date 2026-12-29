import { redirect } from "next/navigation";
import Link from "next/link";
import { Role } from "@prisma/client";
import {
  Users,
  BookOpen,
  UserPlus,
  CheckSquare,
  ArrowRight,
  IndianRupee,
  Calendar,
  Activity,
  BarChart3,
  AlertCircle,
} from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getCachedSchoolById } from "@/lib/tenant-cache";
import { getRequiredModuleForRoute, isModuleEnabledForTenant } from "@/lib/plan-config";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export default async function SchoolAdminDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [
    studentCount,
    staffCount,
    parentCount,
    classCount,
    enquiryCount,
    presentToday,
    currentYear,
    feeAgg,
    expAgg,
    pendingInvoices,
    upcomingExams,
    recentLogs,
    examMarks,
    schoolBrand,
  ] = await Promise.all([
    prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
    prisma.staffProfile.count({ where: { schoolId } }),
    prisma.parentProfile.count({ where: { schoolId } }),
    prisma.classLevel.count({ where: { schoolId } }),
    prisma.admissionEnquiry.count({ where: { schoolId, status: "NEW" } }),
    prisma.attendanceRecord.count({ where: { schoolId, date: today, status: "PRESENT" } }),
    prisma.academicYear.findFirst({ where: { schoolId, isCurrent: true } }),
    prisma.feePayment.aggregate({ where: { schoolId, status: "SUCCESS" }, _sum: { amount: true } }),
    prisma.schoolExpense.aggregate({ where: { schoolId }, _sum: { amount: true } }),
    prisma.feeInvoice.findMany({
      where: { schoolId, status: { in: ["PENDING", "PARTIAL", "OVERDUE"] } },
      select: { totalAmount: true, paidAmount: true },
    }),
    prisma.examSchedule.findMany({
      where: { schoolId, examDate: { gte: today } },
      select: {
        id: true,
        examDate: true,
        examTerm: { select: { name: true } },
        classLevel: { select: { name: true } },
        subject: { select: { name: true } },
      },
      orderBy: { examDate: "asc" },
      take: 4,
    }),
    prisma.auditLog.findMany({
      where: { schoolId },
      select: {
        id: true,
        action: true,
        entityType: true,
        createdAt: true,
        user: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
    prisma.examMark.findMany({
      where: { schoolId },
      select: {
        totalMarks: true,
        examSchedule: {
          select: {
            maxMarks: true,
            classLevel: { select: { name: true } },
          },
        },
      },
      take: 200,
    }),
    getCachedSchoolById(schoolId),
  ]);

  const feeRevenue = Number(feeAgg._sum.amount ?? 0);
  const totalExpenses = Number(expAgg._sum.amount ?? 0);
  const pendingFees = pendingInvoices.reduce(
    (sum, inv) => sum + Math.max(0, Number(inv.totalAmount) - Number(inv.paidAmount)),
    0
  );

  // Class performance averages
  const classPerfMap = new Map<string, { totalPct: number; count: number }>();
  for (const m of examMarks) {
    const cls = m.examSchedule.classLevel.name;
    const pct = m.examSchedule.maxMarks > 0 ? (Number(m.totalMarks ?? 0) / m.examSchedule.maxMarks) * 100 : 0;
    const cur = classPerfMap.get(cls) ?? { totalPct: 0, count: 0 };
    cur.totalPct += pct;
    cur.count += 1;
    classPerfMap.set(cls, cur);
  }
  const classPerf = Array.from(classPerfMap.entries())
    .map(([cls, v]) => ({ cls, avg: Math.round(v.totalPct / v.count) }))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Principal Command Center</h1>
          <p className="text-sm text-slate-500">
            Academic Session:{" "}
            <span className="font-semibold text-slate-800">{currentYear?.name ?? "Not Set"}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="default">Multi-Tenant Scoped</Badge>
          <Link
            href="/admin/settings"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Logo, Login Photo &amp; Settings
          </Link>
        </div>
      </div>

      {/* School Portal Identity & Branding Banner */}
      {schoolBrand && (
        <Card className="border-slate-200/90">
          <CardContent className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-white p-1.5 shadow-xs">
                {schoolBrand.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={schoolBrand.logoUrl} alt={schoolBrand.name} loading="lazy" decoding="async" className="h-full w-full rounded-full object-contain" />
                ) : (
                  <span className="text-[11px] font-bold text-slate-400">No Logo</span>
                )}
              </div>
              {schoolBrand.loginBgUrl && (
                <div className="hidden sm:block h-14 w-24 shrink-0 overflow-hidden rounded-xl border border-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={schoolBrand.loginBgUrl} alt="Login Background" loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </div>
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-bold text-slate-900 truncate">{schoolBrand.name}</p>
                  <span
                    className="inline-block h-3 w-3 rounded-full border border-slate-300"
                    style={{ backgroundColor: schoolBrand.primaryColor || "#dc2626" }}
                    title={`Brand Color: ${schoolBrand.primaryColor}`}
                  />
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {schoolBrand.loginBgUrl ? "Login Background Active" : "Default Login Background"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 truncate">
                  School Logo &amp; Login Background sync automatically across /login, Student ID Cards, Receipts &amp; Portals.
                </p>
              </div>
            </div>
            <Link
              href="/admin/settings"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              Update Logo &amp; Login BG <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Core Counts Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Students</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{studentCount}</p>
              <p className="text-[11px] text-slate-400">{presentToday} present today</p>
            </div>
            <Users className="h-8 w-8 text-blue-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Teaching &amp; Staff</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{staffCount}</p>
              <p className="text-[11px] text-slate-400">{classCount} classes / programs</p>
            </div>
            <BookOpen className="h-8 w-8 text-indigo-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Registered Parents</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{parentCount}</p>
              <Link href="/admin/parents" className="text-[11px] font-semibold text-red-600 hover:underline">
                Manage Parents →
              </Link>
            </div>
            <UserPlus className="h-8 w-8 text-amber-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">New Enquiries</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{enquiryCount}</p>
              <Link href="/admin/admissions" className="text-[11px] font-semibold text-red-600 hover:underline">
                Review Admissions →
              </Link>
            </div>
            <CheckSquare className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Finance Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Fee Collection (YTD)</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{formatCurrencyINR(feeRevenue)}</p>
            </div>
            <IndianRupee className="h-7 w-7 text-emerald-600" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Pending Fee Collection</p>
              <p className="text-2xl font-bold text-red-600 mt-1">{formatCurrencyINR(pendingFees)}</p>
            </div>
            <AlertCircle className="h-7 w-7 text-red-500" />
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Total Expenses</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{formatCurrencyINR(totalExpenses)}</p>
            </div>
            {isModuleEnabledForTenant(schoolBrand, "PAYROLL") && (
              <Link href="/admin/expenses" className="text-xs font-semibold text-red-600 hover:underline">
                Ledger →
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Exams + Recent Activities + Performance */}
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-red-600" />
              Upcoming Examinations
            </CardTitle>
            {isModuleEnabledForTenant(schoolBrand, "EXAMS") && (
              <Link href="/admin/exams" className="text-xs font-semibold text-red-600 hover:underline">
                Manage →
              </Link>
            )}
          </CardHeader>
          <CardContent className="space-y-2.5">
            {upcomingExams.length > 0 ? (
              upcomingExams.map((ex) => (
                <div key={ex.id} className="rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>{ex.classLevel.name} · {ex.subject.name}</span>
                    <span>{new Date(ex.examDate).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</span>
                  </div>
                  <p className="text-slate-500 mt-0.5">{ex.examTerm.name}</p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No upcoming exam dates scheduled.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart3 className="h-4 w-4 text-red-600" />
              Performance Reports
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {classPerf.length > 0 ? (
              classPerf.map((c) => (
                <div key={c.cls} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="font-semibold text-slate-800">{c.cls}</span>
                    <span className="font-medium text-slate-600">{c.avg}% avg</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-red-600" style={{ width: `${Math.min(100, c.avg)}%` }} />
                  </div>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">Publish exam marks to view class-wise performance bars.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Activity className="h-4 w-4 text-red-600" />
              Recent Activities
            </CardTitle>
            <Link href="/admin/audit-logs" className="text-xs font-semibold text-red-600 hover:underline">
              Audit Logs →
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <div key={log.id} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs">
                  <p className="font-semibold text-slate-900">
                    {log.action} · {log.entityType}
                  </p>
                  <p className="text-slate-500">
                    By {log.user?.name ?? "System"} · {new Date(log.createdAt).toLocaleDateString("en-IN")}
                  </p>
                </div>
              ))
            ) : (
              <p className="text-sm text-slate-500">No recent activity logs.</p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Shortcuts */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { label: "Academics & Subjects", href: "/admin/academics" },
          { label: "Parent Directory", href: "/admin/parents" },
          { label: "Communication Hub", href: "/admin/communication" },
          { label: "Events, Inventory & CMS", href: "/admin/campus-hub" },
        ]
          .filter((item) => {
            const reqMod = getRequiredModuleForRoute(item.href);
            return !reqMod || isModuleEnabledForTenant(schoolBrand, reqMod);
          })
          .map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:border-red-300 hover:bg-red-50/40 transition-colors"
          >
            <span>{item.label}</span>
            <ArrowRight className="h-4 w-4 text-red-600" />
          </Link>
        ))}
      </div>
    </div>
  );
}
