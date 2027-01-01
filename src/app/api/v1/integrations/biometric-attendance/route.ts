import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus } from "@prisma/client";
import { hashBiometricApiKey, verifyBiometricApiKey } from "@/lib/biometric-key";
import { prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`bio:${ip}`, 60, 60_000)).allowed) {
      return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
    }

    const auth = req.headers.get("authorization") ?? "";
    const rawKey = auth.replace(/^bearer\s+/i, "").trim();
    if (!rawKey.startsWith("cc_live_")) {
      return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
    }

    const keyHash = hashBiometricApiKey(rawKey);
    const apiKey = await prisma.schoolApiKey.findFirst({
      where: { keyHash, isActive: true },
      select: { id: true, schoolId: true, keyHash: true },
    });
    if (!apiKey || !verifyBiometricApiKey(rawKey, apiKey.keyHash)) {
      return NextResponse.json({ error: "API key not found or revoked" }, { status: 401 });
    }

    const schoolId = apiKey.schoolId;
    const modCheck = await assertSchoolModuleEnabled(schoolId, "BIOMETRIC");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();
    const punches = Array.isArray(body?.punches) ? body.punches : Array.isArray(body) ? body : [];

    const [adminUser, students] = await Promise.all([
      prisma.user.findFirst({ where: { schoolId, role: "SCHOOL_ADMIN" }, select: { id: true } }),
      prisma.studentProfile.findMany({
        where: { schoolId, status: "ACTIVE" },
        include: { user: { select: { email: true } } },
      }),
    ]);

    if (!adminUser) {
      return NextResponse.json({ error: "School admin user missing" }, { status: 400 });
    }

    const byEmail = new Map(students.filter((s) => s.user?.email).map((s) => [s.user!.email.toLowerCase(), s]));
    const byRoll = new Map(students.map((s) => [String(s.rollNumber), s]));

    let processedCount = 0;
    const unmatchedIdentifiers: string[] = [];

    for (const p of punches) {
      const identifier = String(p?.identifier ?? "").trim();
      const stu = byEmail.get(identifier.toLowerCase()) ?? byRoll.get(identifier);
      if (!stu) {
        if (identifier) unmatchedIdentifiers.push(identifier);
        continue;
      }

      const d = p?.date ? new Date(p.date) : new Date();
      d.setHours(0, 0, 0, 0);
      const status = p?.status === "LATE" ? AttendanceStatus.LATE : AttendanceStatus.PRESENT;

      const existing = await prisma.attendanceRecord.findFirst({
        where: { schoolId, studentId: stu.id, date: d, subjectId: null },
        select: { id: true },
      });
      if (existing) {
        await prisma.attendanceRecord.update({
          where: { id: existing.id },
          data: { status, remarks: p?.punchTime ? `Biometric Punch ${p.punchTime}` : "Biometric" },
        });
      } else {
        await prisma.attendanceRecord.create({
          data: {
            schoolId,
            academicYearId: stu.academicYearId,
            sectionId: stu.sectionId,
            studentId: stu.id,
            subjectId: null,
            date: d,
            status,
            markedById: adminUser.id,
            remarks: p?.punchTime ? `Biometric Punch ${p.punchTime}` : "Biometric",
          },
        });
      }
      processedCount++;
    }

    await prisma.schoolApiKey.update({
      where: { id: apiKey.id },
      data: { lastUsedAt: new Date() },
    });

    return NextResponse.json({ processedCount, unmatchedIdentifiers });
  } catch {
    return NextResponse.json({ error: "Biometric ingestion failed" }, { status: 400 });
  }
}
