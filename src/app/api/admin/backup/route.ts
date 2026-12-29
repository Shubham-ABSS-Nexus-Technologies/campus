import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { decryptField, maskAadhaar } from "@/lib/crypto";

export async function GET() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "MULTI_BRANCH");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }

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
      prisma.school.findUnique({
        where: { id: schoolId },
        select: {
          id: true,
          name: true,
          slug: true,
          customDomain: true,
          board: true,
          affiliationNo: true,
          email: true,
          phone: true,
          address: true,
          city: true,
          state: true,
          pincode: true,
          institutionType: true,
          subscriptionPlan: true,
          studentCap: true,
          enabledModules: true,
          createdAt: true,
        },
      }),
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

    const safeStudents = students.map(({ aadhaarEncrypted, ...rest }) => ({
      ...rest,
      maskedAadhaar: maskAadhaar(decryptField(aadhaarEncrypted)),
    }));
    const safeStaff = staff.map(({ salaryEncrypted, ...rest }) => ({
      ...rest,
      hasSalaryRecord: Boolean(salaryEncrypted),
    }));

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
      students: safeStudents,
      staff: safeStaff,
      parents,
      feeInvoices,
      notices,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store, private",
        "Content-Disposition": `attachment; filename="campuscore-backup-${school?.slug ?? "tenant"}-${new Date()
          .toISOString()
          .slice(0, 10)}.json"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate backup" }, { status: 500 });
  }
}
