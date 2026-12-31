import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, PayrollStatus, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const attendanceBodySchema = z.object({
  type: z.literal("STAFF_ATTENDANCE"),
  staffId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
  status: z.nativeEnum(AttendanceStatus),
});

const payrollBodySchema = z.object({
  type: z.literal("RUN_PAYROLL"),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Month must be YYYY-MM format"),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body?.type === "STAFF_ATTENDANCE") {
      const branchCheck = assertBranchPermission(session, schoolId, "hr.manage", {
        allowHomeRoles: [Role.SCHOOL_ADMIN],
      });
      if (!branchCheck.ok) {
        return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
      }
      const parsed = attendanceBodySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ error: "Valid staffId, date, and attendance status required." }, { status: 400 });
      }

      // Cross-tenant check: verify staff belongs strictly to this schoolId
      const staff = await prisma.staffProfile.findFirst({
        where: { id: parsed.data.staffId, schoolId },
        select: { id: true },
      });
      if (!staff) {
        return NextResponse.json({ error: "Staff member not found in this school." }, { status: 404 });
      }

      const targetDate = new Date(parsed.data.date);
      if (Number.isNaN(targetDate.getTime())) {
        return NextResponse.json({ error: "Invalid attendance date." }, { status: 400 });
      }
      targetDate.setHours(0, 0, 0, 0);

      await prisma.staffAttendance.upsert({
        where: {
          schoolId_staffId_date: {
            schoolId,
            staffId: staff.id,
            date: targetDate,
          },
        },
        update: { status: parsed.data.status },
        create: {
          schoolId,
          staffId: staff.id,
          date: targetDate,
          status: parsed.data.status,
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (body?.type === "RUN_PAYROLL") {
      const branchCheck = assertBranchPermission(session, schoolId, "payroll.approve", {
        allowHomeRoles: [Role.SCHOOL_ADMIN, Role.ACCOUNTANT],
      });
      if (!branchCheck.ok) {
        return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
      }
      const modCheck = await assertSchoolModuleEnabled(schoolId, "PAYROLL");
      if (!modCheck.ok) {
        return NextResponse.json({ error: modCheck.error }, { status: 403 });
      }

      const parsed = payrollBodySchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message ?? "Invalid month format (expected YYYY-MM)." },
          { status: 400 }
        );
      }

      const month = parsed.data.month;
      const [yearStr, monthStr] = month.split("-");
      const monthStart = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 1));
      const monthEnd = new Date(Date.UTC(Number(yearStr), Number(monthStr), 0, 23, 59, 59));

      const [staffList, existingRuns] = await Promise.all([
        prisma.staffProfile.findMany({
          where: { schoolId },
          include: { user: { select: { isActive: true } } },
        }),
        prisma.payrollRun.findMany({
          where: { schoolId, month },
          select: { staffId: true, status: true },
        }),
      ]);

      const alreadyPaidSet = new Set(
        existingRuns.filter((r) => r.status === PayrollStatus.PAID).map((r) => r.staffId)
      );

      let processedCount = 0;
      let skippedAlreadyPaid = 0;
      let skippedNoSalary = 0;

      for (const st of staffList) {
        if (!st.user.isActive) continue;
        if (alreadyPaidSet.has(st.id)) {
          skippedAlreadyPaid++;
          continue;
        }

        const decrypted = st.salaryEncrypted ? decryptField(st.salaryEncrypted) : null;
        const basic = decrypted ? Number(decrypted) : 0;
        if (!Number.isFinite(basic) || basic <= 0) {
          skippedNoSalary++;
          continue;
        }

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

        await prisma.payrollRun.upsert({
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
            paidAt: new Date(),
          },
        });
        processedCount++;
      }

      await recordAuditLog({
        schoolId,
        userId: session.userId,
        action: "CREATE",
        entityType: "PAYROLL_RUN",
        entityId: month,
        newData: { month, processedCount, skippedAlreadyPaid, skippedNoSalary },
      });

      return NextResponse.json({
        count: processedCount,
        skippedAlreadyPaid,
        skippedNoSalary,
      });
    }

    return NextResponse.json({ error: "Invalid type" }, { status: 400 });
  } catch (err) {
    console.error("HR/Payroll error:", err);
    return NextResponse.json({ error: "Operation failed" }, { status: 500 });
  }
}
