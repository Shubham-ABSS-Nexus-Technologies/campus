import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, PayrollStatus } from "@prisma/client";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "hr.manage") && !hasActivePermission(session, "payroll.approve")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.type === "STAFF_ATTENDANCE") {
      const targetDate = new Date(body.date);
      targetDate.setHours(0, 0, 0, 0);

      await prisma.staffAttendance.upsert({
        where: {
          schoolId_staffId_date: {
            schoolId,
            staffId: body.staffId,
            date: targetDate,
          },
        },
        update: { status: body.status as AttendanceStatus },
        create: {
          schoolId,
          staffId: body.staffId,
          date: targetDate,
          status: body.status as AttendanceStatus,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.type === "RUN_PAYROLL") {
      const month = String(body.month); // YYYY-MM
      const staffList = await prisma.staffProfile.findMany({
        where: { schoolId },
        include: { user: true },
      });

      const [yearStr, monthStr] = month.split("-");
      const monthStart = new Date(Number(yearStr), Number(monthStr) - 1, 1);
      const monthEnd = new Date(Number(yearStr), Number(monthStr), 0);

      const runs = [];
      for (const st of staffList) {
        if (!st.user.isActive) continue;
        const basic = Number(decryptField(st.salaryEncrypted) ?? "45000");
        const allowances = Math.round(basic * 0.15); // 15% HRA/DA
        const absentCount = await prisma.staffAttendance.count({
          where: {
            schoolId,
            staffId: st.id,
            status: AttendanceStatus.ABSENT,
            date: { gte: monthStart, lte: monthEnd },
          },
        });
        const deductions = Math.round((basic / 30) * absentCount);
        const netPay = Math.max(basic + allowances - deductions, 0);

        const run = await prisma.payrollRun.upsert({
          where: { schoolId_staffId_month: { schoolId, staffId: st.id, month } },
          update: {
            basicSalary: basic,
            allowances,
            deductions,
            netPay,
            unpaidLeaveDays: absentCount,
            status: PayrollStatus.PAID,
            paidAt: new Date(),
          },
          create: {
            schoolId,
            staffId: st.id,
            month,
            basicSalary: basic,
            allowances,
            deductions,
            netPay,
            unpaidLeaveDays: absentCount,
            status: PayrollStatus.PAID,
          },
        });
        runs.push(run);
      }

      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "CREATE",
        entityType: "PAYROLL_RUN",
        entityId: month,
        newData: { month, processedStaffCount: runs.length },
      });

      return NextResponse.json({ count: runs.length });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (err) {
    console.error("HR/Payroll error:", err);
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }
}
