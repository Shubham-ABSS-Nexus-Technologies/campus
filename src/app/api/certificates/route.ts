import { NextRequest, NextResponse } from "next/server";
import { CertificateType, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { recordAuditLog } from "@/lib/audit";
import { cuidOrIdSchema, parseValidatedJson } from "@/lib/validation";

const certificateCreateSchema = z.object({
  studentId: cuidOrIdSchema,
  type: z.nativeEnum(CertificateType),
  remarks: z.string().trim().max(2000).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ADMISSIONS");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = await parseValidatedJson(req, certificateCreateSchema);
    if (!parsed.ok) return parsed.response;
    const { studentId, type, remarks } = parsed.data;

    const count = await prisma.studentCertificate.count({ where: { schoolId, type } });
    const prefix =
      type === CertificateType.TRANSFER_CERTIFICATE
        ? "TC"
        : type === CertificateType.BONAFIDE
        ? "BON"
        : "ID";
    const certificateNo = `${prefix}-${new Date().getFullYear()}-${String(count + 1).padStart(4, "0")}`;

    const cert = await prisma.studentCertificate.create({
      data: {
        schoolId,
        studentId,
        type: type as CertificateType,
        certificateNo,
        remarks,
        issuedById: session.userId,
      },
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "CERTIFICATE_ISSUED",
      entityId: cert.id,
      newData: { certificateNo, type, studentId },
    });

    return NextResponse.json({ certificate: cert }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to issue certificate" }, { status: 400 });
  }
}
