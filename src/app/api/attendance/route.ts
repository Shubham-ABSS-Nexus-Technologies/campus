import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { invalidateTenantCache } from "@/lib/tenant-cache";
import { sendAbsentAlertEmail } from "@/lib/mail";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { getTeacherAccessScope } from "@/lib/security";
import { logError, observeApi } from "@/lib/logger";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function toIstDateStr(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

const attendanceBatchSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().nullable().optional(),
  date: z.string().regex(DATE_RE, "Date must be YYYY-MM-DD"),
  records: z.array(
    z.object({
      studentId: z.string().min(1),
      status: z.nativeEnum(AttendanceStatus).nullable(),
      lateMinutes: z.coerce.number().int().min(1).max(300).nullable().optional(),
      remarks: z.string().optional(),
    })
  ),
});

export async function GET(req: NextRequest) {
  return observeApi({ route: "/api/attendance", method: "GET" }, async () => {
    try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ATTENDANCE");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const sectionId = req.nextUrl.searchParams.get("sectionId");
    const rawSubjectId = req.nextUrl.searchParams.get("subjectId");
    const cleanSubjectId = rawSubjectId && rawSubjectId.trim() ? rawSubjectId.trim() : null;
    const todayStr = toIstDateStr(new Date());
    const dateStr = req.nextUrl.searchParams.get("date") ?? todayStr;

    if (!sectionId) {
      return NextResponse.json({ error: "sectionId is required" }, { status: 400 });
    }
    if (!DATE_RE.test(dateStr)) {
      return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
    }

    const section = await prisma.section.findFirst({
      where: { id: sectionId, schoolId },
      include: {
        academicYear: { select: { startDate: true, endDate: true, name: true } },
      },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    if (cleanSubjectId) {
      const subject = await prisma.subject.findFirst({
        where: { id: cleanSubjectId, schoolId },
        select: { id: true },
      });
      if (!subject) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
    }

    if (session.role === Role.TEACHER) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      if (!scope.assignedSectionIds.has(section.id)) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to this class section." },
          { status: 403 }
        );
      }
      if (
        cleanSubjectId &&
        !scope.classTeacherClassLevelIds.has(section.classLevelId) &&
        !scope.assignedSubjectIds.has(cleanSubjectId)
      ) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to mark attendance for this subject." },
          { status: 403 }
        );
      }
    }

    const sessionStartStr = section.academicYear.startDate.toISOString().slice(0, 10);
    const sessionEndStr = section.academicYear.endDate.toISOString().slice(0, 10);
    const maxAllowedDate = todayStr < sessionEndStr ? todayStr : sessionEndStr;
    const parsedUtcDate = new Date(`${dateStr}T00:00:00.000Z`);
    const isSunday = parsedUtcDate.getUTCDay() === 0;
    const holidayEvent = await prisma.campusEvent.findFirst({
      where: { schoolId, category: "HOLIDAY", eventDate: parsedUtcDate },
      select: { title: true },
    });
    const isHoliday = isSunday || Boolean(holidayEvent);

    let dateRangeError: string | null = null;
    if (dateStr > todayStr) {
      dateRangeError = `Future attendance is not allowed. You can only mark attendance up to today (${todayStr}).`;
    } else if (dateStr < sessionStartStr) {
      dateRangeError = `Attendance cannot be marked before this class session started (${sessionStartStr}).`;
    } else if (dateStr > sessionEndStr) {
      dateRangeError = `Attendance cannot be marked after this academic session ended (${sessionEndStr}).`;
    } else if (isSunday) {
      dateRangeError = "Sunday is a Weekly Holiday. Attendance cannot be marked on Sundays.";
    } else if (holidayEvent) {
      dateRangeError = `School Holiday (${holidayEvent.title}). Attendance is closed on holidays.`;
    }

    const targetDate = new Date(dateStr);
    targetDate.setHours(0, 0, 0, 0);

    const [students, existing] = await Promise.all([
      prisma.studentProfile.findMany({
        where: { schoolId, sectionId, status: "ACTIVE" },
        orderBy: { rollNumber: "asc" },
      }),
      prisma.attendanceRecord.findMany({
        where: { schoolId, sectionId, date: targetDate, subjectId: cleanSubjectId },
      }),
    ]);

    const statusMap = new Map(existing.map((e) => [e.studentId, e]));
    const roster = students.map((s) => {
      const rec = statusMap.get(s.id);
      const admDateStr = s.admissionDate.toISOString().slice(0, 10);
      const enrolledFrom = admDateStr > sessionStartStr ? admDateStr : sessionStartStr;
      const isEligibleOnDate = !dateRangeError && dateStr >= enrolledFrom && dateStr <= maxAllowedDate;
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: `${s.firstName} ${s.lastName}`,
        admissionNumber: s.admissionNumber,
        enrolledFrom,
        isEligibleOnDate,
        status: rec?.status ?? null,
        lateMinutes: rec?.lateMinutes ?? null,
        remarks: rec?.remarks ?? "",
        alertSentAt: rec?.alertSentAt ?? null,
      };
    });

    return NextResponse.json({
      roster,
      date: dateStr,
      today: todayStr,
      sessionStartDate: sessionStartStr,
      maxAllowedDate,
      isHoliday,
      dateRangeError,
      subjectId: cleanSubjectId,
    });
    } catch {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  });
}

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/attendance", method: "POST" }, async () => {
    try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ATTENDANCE");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = attendanceBatchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { sectionId, subjectId, date, records } = parsed.data;
    const cleanSubjectId = subjectId && subjectId.trim() ? subjectId.trim() : null;
    const todayStr = toIstDateStr(new Date());

    if (date > todayStr) {
      return NextResponse.json(
        { error: `Future attendance is not allowed. Maximum allowed date is ${todayStr}.` },
        { status: 400 }
      );
    }

    const section = await prisma.section.findFirst({
      where: { id: sectionId, schoolId },
      include: { academicYear: { select: { startDate: true, endDate: true } } },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    if (cleanSubjectId) {
      const subject = await prisma.subject.findFirst({
        where: { id: cleanSubjectId, schoolId },
        select: { id: true },
      });
      if (!subject) {
        return NextResponse.json({ error: "Subject not found" }, { status: 404 });
      }
    }

    if (session.role === Role.TEACHER) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      if (!scope.assignedSectionIds.has(section.id)) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to mark attendance for this class section." },
          { status: 403 }
        );
      }
      if (
        cleanSubjectId &&
        !scope.classTeacherClassLevelIds.has(section.classLevelId) &&
        !scope.assignedSubjectIds.has(cleanSubjectId)
      ) {
        return NextResponse.json(
          { error: "Forbidden: You are not assigned to mark attendance for this subject." },
          { status: 403 }
        );
      }
    }

    const sessionStartStr = section.academicYear.startDate.toISOString().slice(0, 10);
    const sessionEndStr = section.academicYear.endDate.toISOString().slice(0, 10);

    if (date < sessionStartStr) {
      return NextResponse.json(
        { error: `Attendance cannot be marked before the class session started (${sessionStartStr}).` },
        { status: 400 }
      );
    }
    if (date > sessionEndStr) {
      return NextResponse.json(
        { error: `Attendance cannot be marked after the academic session ended (${sessionEndStr}).` },
        { status: 400 }
      );
    }

    const parsedUtcDate = new Date(`${date}T00:00:00.000Z`);
    if (parsedUtcDate.getUTCDay() === 0) {
      return NextResponse.json(
        { error: "Sunday is a Weekly Holiday. Attendance cannot be marked on Sundays." },
        { status: 400 }
      );
    }
    const holidayEvent = await prisma.campusEvent.findFirst({
      where: { schoolId, category: "HOLIDAY", eventDate: parsedUtcDate },
      select: { title: true },
    });
    if (holidayEvent) {
      return NextResponse.json(
        { error: `School Holiday (${holidayEvent.title}). Attendance cannot be marked on holidays.` },
        { status: 400 }
      );
    }

    const studentsInSection = await prisma.studentProfile.findMany({
      where: { schoolId, sectionId, status: "ACTIVE" },
      select: { id: true, firstName: true, lastName: true, admissionDate: true },
    });
    const studentMap = new Map(studentsInSection.map((s) => [s.id, s]));

    const unmarkedInPayload = records.filter((r) => r.status === null);
    if (unmarkedInPayload.length > 0) {
      return NextResponse.json(
        {
          error: `${unmarkedInPayload.length} student(s) are still Not Marked. Please mark every student as Present, Absent, or Late before saving.`,
        },
        { status: 400 }
      );
    }

    for (const r of records) {
      const stu = studentMap.get(r.studentId);
      if (!stu) {
        return NextResponse.json({ error: "Invalid student for this class section." }, { status: 400 });
      }
      const admDateStr = stu.admissionDate.toISOString().slice(0, 10);
      const enrolledFrom = admDateStr > sessionStartStr ? admDateStr : sessionStartStr;
      if (date < enrolledFrom) {
        return NextResponse.json(
          {
            error: `Cannot mark attendance for ${stu.firstName} ${stu.lastName} on ${date} — student joined on ${admDateStr}.`,
          },
          { status: 400 }
        );
      }
    }

    const recordStudentIds = new Set(records.map((r) => r.studentId));
    const missingEligible = studentsInSection.filter((stu) => {
      const admDateStr = stu.admissionDate.toISOString().slice(0, 10);
      const enrolledFrom = admDateStr > sessionStartStr ? admDateStr : sessionStartStr;
      return date >= enrolledFrom && !recordStudentIds.has(stu.id);
    });
    if (missingEligible.length > 0) {
      return NextResponse.json(
        {
          error: `${missingEligible.length} eligible student(s) are still Not Marked. Please mark all students before saving.`,
        },
        { status: 400 }
      );
    }

    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    const now = new Date();

    const absentAlerts: string[] = [];
    const validRecords = records.filter((r) => r.status !== null);
    const savedCount = validRecords.length;

    // Batch fetch existing attendance rows in 1 query (eliminates N+1 findFirst loop)
    const existingRows = await prisma.attendanceRecord.findMany({
      where: {
        schoolId,
        date: targetDate,
        subjectId: cleanSubjectId,
        studentId: { in: validRecords.map((r) => r.studentId) },
      },
      select: { id: true, studentId: true },
    });
    const existingByStudentId = new Map(existingRows.map((row) => [row.studentId, row.id]));

    const toCreate: Array<{
      schoolId: string;
      academicYearId: string;
      sectionId: string;
      studentId: string;
      subjectId: string | null;
      date: Date;
      status: AttendanceStatus;
      lateMinutes: number | null;
      markedById: string;
      remarks: string | undefined;
      alertSentAt: Date | null;
    }> = [];

    const toUpdate: Array<{
      id: string;
      status: AttendanceStatus;
      lateMinutes: number | null;
      remarks: string | undefined;
      isAbsent: boolean;
    }> = [];

    for (const r of validRecords) {
      if (r.status === null) continue;
      const isAbsent = r.status === AttendanceStatus.ABSENT;
      const lateMins = r.status === AttendanceStatus.LATE ? (r.lateMinutes ?? null) : null;
      const existingId = existingByStudentId.get(r.studentId);

      if (existingId) {
        toUpdate.push({
          id: existingId,
          status: r.status,
          lateMinutes: lateMins,
          remarks: r.remarks,
          isAbsent,
        });
      } else {
        toCreate.push({
          schoolId,
          academicYearId: section.academicYearId,
          sectionId,
          studentId: r.studentId,
          subjectId: cleanSubjectId,
          date: targetDate,
          status: r.status,
          lateMinutes: lateMins,
          markedById: session.userId,
          remarks: r.remarks,
          alertSentAt: isAbsent ? now : null,
        });
      }

      if (isAbsent) {
        absentAlerts.push(r.studentId);
      }
    }

    await prisma.$transaction(async (tx) => {
      if (toCreate.length > 0) {
        await tx.attendanceRecord.createMany({ data: toCreate });
      }
      if (toUpdate.length > 0) {
        await Promise.all(
          toUpdate.map((u) =>
            tx.attendanceRecord.update({
              where: { id: u.id },
              data: {
                status: u.status,
                lateMinutes: u.lateMinutes,
                markedById: session.userId,
                remarks: u.remarks,
                ...(u.isAbsent ? { alertSentAt: now } : {}),
              },
            })
          )
        );
      }
    });

    // Non-blocking absent email alerts to linked parents
    if (absentAlerts.length > 0) {
      try {
        const absentStudents = await prisma.studentProfile.findMany({
          where: { id: { in: absentAlerts }, schoolId },
          include: {
            school: { select: { name: true, whatsappEnabled: true } },
            parents: {
              include: { parent: { include: { user: { select: { email: true, name: true, phone: true } } } } },
              take: 1,
            },
          },
        });
        for (const stu of absentStudents) {
          const pUser = stu.parents[0]?.parent.user;
          if (pUser?.email) {
            void sendAbsentAlertEmail({
              parentEmail: pUser.email,
              parentName: pUser.name,
              studentName: `${stu.firstName} ${stu.lastName}`,
              schoolName: stu.school.name,
              date,
            });
          }
          if (pUser?.phone) {
            void sendWhatsAppMessage({
              toPhone: pUser.phone,
              templateName: "absent_alert",
              bodyText: `${stu.school.name}: ${stu.firstName} ${stu.lastName} was marked ABSENT on ${date}.`,
              schoolWhatsappEnabled: stu.school.whatsappEnabled,
            });
          }
        }
      } catch (mailErr) {
        console.error("Non-blocking absent mail error:", mailErr);
      }
    }

    return NextResponse.json({
      savedCount,
      absentAlertCount: absentAlerts.length,
      message:
        absentAlerts.length > 0
          ? `Attendance saved for ${savedCount} student(s). Instant absent alerts dispatched to ${absentAlerts.length} parent(s).`
          : `Attendance saved for all ${savedCount} students.`,
    });
    } catch (err) {
      logError({
        event: "attendance_post_error",
        error: err instanceof Error ? err.message : String(err),
      });
      return NextResponse.json({ error: "Failed to save attendance" }, { status: 500 });
    }
  });
}

const modeSchema = z.object({
  attendanceMode: z.enum(["DAILY", "SUBJECT_WISE"]),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "ATTENDANCE");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = modeSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid attendance mode" }, { status: 400 });
    }

    const updated = await prisma.school.update({
      where: { id: schoolId },
      data: { attendanceMode: parsed.data.attendanceMode },
      select: { id: true, slug: true, attendanceMode: true },
    });

    invalidateTenantCache(updated.id, updated.slug);

    return NextResponse.json({
      attendanceMode: updated.attendanceMode,
      message:
        updated.attendanceMode === "SUBJECT_WISE"
          ? "School attendance mode set to Subject-Wise Attendance."
          : "School attendance mode set to Daily Once Attendance (Main).",
    });
  } catch (err) {
    console.error("Attendance mode PATCH error:", err);
    return NextResponse.json({ error: "Only School Admin can change attendance mode" }, { status: 403 });
  }
}
