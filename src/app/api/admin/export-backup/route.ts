import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { logAudit } from "@/lib/audit";

export async function GET() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "MULTI_BRANCH");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }

    const [school, users, classLevels, attendanceRecords, feeInvoices, examMarks] =
      await Promise.all([
        prisma.school.findUnique({
          where: { id: schoolId },
          select: {
            id: true,
            name: true,
            slug: true,
            board: true,
            affiliationNo: true,
            email: true,
            phone: true,
            address: true,
            city: true,
            institutionType: true,
            subscriptionPlan: true,
            createdAt: true,
          },
        }),
        prisma.user.findMany({
          where: { schoolId },
          select: {
            id: true,
            email: true,
            name: true,
            phone: true,
            role: true,
            isActive: true,
            createdAt: true,
          },
        }),
        prisma.classLevel.findMany({ where: { schoolId }, include: { sections: true } }),
        prisma.attendanceRecord.findMany({ where: { schoolId }, take: 5000 }),
        prisma.feeInvoice.findMany({ where: { schoolId }, take: 5000 }),
        prisma.examMark.findMany({ where: { schoolId }, take: 5000 }),
      ]);

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "TENANT_DATA_EXPORTED",
      entityId: schoolId,
      newData: { users: users.length, invoices: feeInvoices.length },
    });

    const payload = {
      exportedAt: new Date().toISOString(),
      school,
      users,
      classLevels,
      attendanceRecords,
      feeInvoices,
      examMarks,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, private",
        "Content-Disposition": `attachment; filename="campuscore-backup-${school?.slug ?? schoolId}.json"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
