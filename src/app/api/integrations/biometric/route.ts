import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { recordAuditLog } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const apiKey = req.headers.get("x-school-api-key")?.trim();
    if (!apiKey || apiKey.length < 16) {
      return NextResponse.json({ error: "Invalid or missing x-school-api-key header" }, { status: 401 });
    }

    const school = await prisma.school.findUnique({
      where: { biometricApiKey: apiKey },
    });
    if (!school || !school.isActive) {
      return NextResponse.json({ error: "Invalid school biometric API key" }, { status: 403 });
    }

    const { deviceId, cardOrEmpCode, punchTime } = await req.json();
    if (!cardOrEmpCode) {
      return NextResponse.json({ error: "cardOrEmpCode is required" }, { status: 400 });
    }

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
    console.error("Biometric webhook error:", err);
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
    const newKey = `cc_bio_${crypto.randomBytes(24).toString("hex")}`;
    await prisma.school.update({
      where: { id: schoolId },
      data: { biometricApiKey: newKey },
    });
    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "BIOMETRIC_API_KEY_ROTATED",
      entityId: schoolId,
      newData: { keyPrefix: newKey.slice(0, 14) },
    });
    return NextResponse.json({ biometricApiKey: newKey });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
