import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import {
  generateBiometricApiKey,
  hashBiometricApiKey,
  verifyBiometricApiKey,
} from "@/lib/biometric-key";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";
import { checkDistributedRateLimit } from "@/lib/rate-limit";

const punchSchema = z.object({
  deviceId: z.string().trim().max(64).optional(),
  cardOrEmpCode: z.string().trim().min(1, "cardOrEmpCode is required").max(64),
  punchTime: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const apiKey = req.headers.get("x-school-api-key")?.trim();
    if (!apiKey) {
      return NextResponse.json({ error: "Invalid or missing x-school-api-key header" }, { status: 401 });
    }

    const incomingHash = hashBiometricApiKey(apiKey);
    const school = await prisma.school.findUnique({
      where: { biometricApiKeyHash: incomingHash },
    });
    if (
      !school ||
      !school.isActive ||
      !verifyBiometricApiKey(apiKey, school.biometricApiKeyHash)
    ) {
      return NextResponse.json({ error: "Invalid or missing x-school-api-key header" }, { status: 401 });
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = punchSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "cardOrEmpCode is required" },
        { status: 400 }
      );
    }

    const { deviceId, cardOrEmpCode, punchTime } = parsed.data;

    const punch = punchTime ? new Date(punchTime) : new Date();
    const targetDate = new Date(punch);
    targetDate.setHours(0, 0, 0, 0);
    const isLate = punch.getHours() > 8 || (punch.getHours() === 8 && punch.getMinutes() > 30);
    const attStatus = isLate ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;

    // 1. Check Staff employeeCode
    const staff = await prisma.staffProfile.findFirst({
      where: { schoolId: school.id, employeeCode: String(cardOrEmpCode).toUpperCase() },
      include: { user: { select: { name: true } } },
    });

    if (staff) {
      await prisma.staffAttendance.upsert({
        where: {
          schoolId_staffId_date: { schoolId: school.id, staffId: staff.id, date: targetDate },
        },
        update: { status: attStatus, remarks: `Biometric (${deviceId ?? "BIO-01"})` },
        create: {
          schoolId: school.id,
          staffId: staff.id,
          date: targetDate,
          status: attStatus,
          remarks: `Biometric (${deviceId ?? "BIO-01"})`,
        },
      });
      return NextResponse.json({
        ok: true,
        matchedType: "STAFF",
        name: staff.user.name,
        status: attStatus,
      });
    }

    // 2. Check Student admissionNumber
    const student = await prisma.studentProfile.findFirst({
      where: { schoolId: school.id, admissionNumber: String(cardOrEmpCode).toUpperCase() },
    });

    if (student) {
      const marker = await prisma.user.findFirst({
        where: { schoolId: school.id, role: Role.SCHOOL_ADMIN },
        select: { id: true },
      });
      if (!marker) {
        return NextResponse.json({ error: "No admin user found for school" }, { status: 400 });
      }

      const existing = await prisma.attendanceRecord.findFirst({
        where: {
          schoolId: school.id,
          studentId: student.id,
          date: targetDate,
          subjectId: null,
        },
        select: { id: true },
      });

      if (existing) {
        await prisma.attendanceRecord.update({
          where: { id: existing.id },
          data: { status: attStatus, remarks: `RFID (${deviceId ?? "RFID-01"})` },
        });
      } else {
        await prisma.attendanceRecord.create({
          data: {
            schoolId: school.id,
            academicYearId: student.academicYearId,
            sectionId: student.sectionId,
            studentId: student.id,
            subjectId: null,
            date: targetDate,
            status: attStatus,
            markedById: marker.id,
            remarks: `RFID (${deviceId ?? "RFID-01"})`,
          },
        });
      }

      return NextResponse.json({
        ok: true,
        matchedType: "STUDENT",
        name: `${student.firstName} ${student.lastName}`,
        status: attStatus,
      });
    }

    return NextResponse.json({ error: "No matching student or staff code" }, { status: 404 });
  } catch (err) {
    console.error("Biometric webhook error:", err instanceof Error ? err.message : "unknown_error");
    return NextResponse.json({ error: "Biometric punch failed" }, { status: 500 });
  }
}

export async function PATCH() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "BIOMETRIC");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const rl = await checkDistributedRateLimit(`bio-rotate:${schoolId}`, 5, 3_600_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many key rotation requests. Please try again later." },
        { status: 429 }
      );
    }
    const { rawKey, keyHash, keyPrefix } = generateBiometricApiKey();
    await prisma.$transaction(async (tx) => {
      await tx.school.update({
        where: { id: schoolId },
        data: {
          biometricApiKeyHash: keyHash,
          biometricApiKeyPrefix: keyPrefix,
        },
      });
      await recordAuditLog({
        tx,
        schoolId,
        userId: session.userId,
        action: "UPDATE",
        entityType: "BIOMETRIC_KEY",
        entityId: schoolId,
        newData: { action: "ROTATE" },
      });
    });
    return NextResponse.json({ biometricApiKey: rawKey, keyPrefix });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
