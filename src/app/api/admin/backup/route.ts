import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

export async function GET() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);

    const [
      school,
      academicYears,
      classes,
      sections,
      subjects,
      students,
      staff,
      parents,
      feeInvoices,
      notices,
    ] = await Promise.all([
      prisma.school.findUnique({ where: { id: schoolId } }),
      prisma.academicYear.findMany({ where: { schoolId } }),
      prisma.classLevel.findMany({ where: { schoolId } }),
      prisma.section.findMany({ where: { schoolId } }),
      prisma.subject.findMany({ where: { schoolId } }),
      prisma.studentProfile.findMany({ where: { schoolId } }),
      prisma.staffProfile.findMany({ where: { schoolId } }),
      prisma.parentProfile.findMany({ where: { schoolId } }),
      prisma.feeInvoice.findMany({ where: { schoolId } }),
      prisma.notice.findMany({ where: { schoolId } }),
    ]);

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "TENANT_BACKUP",
      entityId: schoolId,
    });

    const payload = {
      exportedAt: new Date().toISOString(),
      schoolSlug: school?.slug,
      school,
      academicYears,
      classes,
      sections,
      subjects,
      students,
      staff,
      parents,
      feeInvoices,
      notices,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="campuscore-backup-${school?.slug ?? "tenant"}-${new Date()
          .toISOString()
          .slice(0, 10)}.json"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate backup" }, { status: 500 });
  }
}
