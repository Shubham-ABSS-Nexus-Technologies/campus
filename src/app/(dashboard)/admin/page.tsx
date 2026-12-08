import { redirect } from "next/navigation";
import Link from "next/link";
import { Role } from "@prisma/client";
import { Users, BookOpen, UserPlus, CheckSquare, ArrowRight, IndianRupee } from "lucide-react";
import { getSession } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/primitives";
import { formatCurrencyINR } from "@/lib/utils";

export default async function SchoolAdminDashboard() {
  const session = await getSession();
  if (!session || session.role !== Role.SCHOOL_ADMIN) redirect("/login");
  const schoolId = assertTenantId(session.schoolId);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [studentCount, staffCount, enquiryCount, presentToday, currentYear, feeAgg, expAgg] =
    await Promise.all([
      prisma.studentProfile.count({ where: { schoolId, status: "ACTIVE" } }),
      prisma.staffProfile.count({ where: { schoolId } }),
      prisma.admissionEnquiry.count({ where: { schoolId, status: "NEW" } }),
      prisma.attendanceRecord.count({ where: { schoolId, date: today, status: "PRESENT" } }),
      prisma.academicYear.findFirst({ where: { schoolId, isCurrent: true } }),
      prisma.feePayment.aggregate({ where: { schoolId, status: "SUCCESS" }, _sum: { amount: true } }),
      prisma.schoolExpense.aggregate({ where: { schoolId }, _sum: { amount: true } }),
    ]);

  const feeRevenue = Number(feeAgg._sum.amount ?? 0);
  const totalExpenses = Number(expAgg._sum.amount ?? 0);
  const netSurplus = feeRevenue - totalExpenses;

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
        <Badge variant="default">Multi-Tenant Scoped</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Active Students</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{studentCount}</p>
            </div>
            <Users className="h-8 w-8 text-blue-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Teaching &amp; Staff</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{staffCount}</p>
            </div>
            <BookOpen className="h-8 w-8 text-indigo-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">New Enquiries</p>
              <p className="text-2xl font-bold text-slate-900 mt-1">{enquiryCount}</p>
            </div>
            <UserPlus className="h-8 w-8 text-amber-600" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Present Today</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">{presentToday}</p>
            </div>
            <CheckSquare className="h-8 w-8 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Financial Summary Card */}
      <Card className="border-slate-200 bg-gradient-to-r from-slate-900 to-blue-950 text-white">
        <CardHeader>
          <CardTitle className="text-white flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-400" />
            Financial Summary (Fee Revenue vs. Expenses)
          </CardTitle>
          <Link href="/admin/expenses" className="text-xs font-semibold text-blue-300 hover:underline">
            Open Ledger →
          </Link>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs text-slate-300">Fee Revenue Collected</p>
            <p className="text-xl font-bold text-emerald-400">{formatCurrencyINR(feeRevenue)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-300">Operational Expenses</p>
            <p className="text-xl font-bold text-amber-300">{formatCurrencyINR(totalExpenses)}</p>
          </div>
          <div>
            <p className="text-xs text-slate-300">Net Surplus</p>
            <p className="text-xl font-bold text-white">{formatCurrencyINR(netSurplus)}</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="hover:border-blue-300 transition-colors">
          <CardHeader><CardTitle>Staff, HR &amp; Payroll</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">
              Manage staff directory, daily attendance, subject allocations, and monthly PDF salary slips.
            </p>
            <Link href="/admin/staff" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline">
              Open Staff &amp; HR <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-blue-300 transition-colors">
          <CardHeader><CardTitle>Timetable &amp; Substitutions</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">
              Weekly class grid with double-booking prevention and 1-click daily teacher substitution desk.
            </p>
            <Link href="/admin/timetable" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline">
              Open Timetable <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>

        <Card className="hover:border-blue-300 transition-colors">
          <CardHeader><CardTitle>Certificates &amp; Governance</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-slate-600">
              Issue TC, Bonafide &amp; QR ID Cards, inspect Audit Logs, and resolve Campus Helpdesk tickets.
            </p>
            <Link href="/admin/certificates" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 hover:underline">
              Open Certificates <ArrowRight className="h-4 w-4" />
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
