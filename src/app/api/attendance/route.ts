import { NextRequest, NextResponse } from "next/server";
import { AttendanceStatus, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { invalidateTenantCache } from "@/lib/tenant-cache";
import { sendAbsentAlertEmail } from "@/lib/mail";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

const attendanceBatchSchema = z.object({
  sectionId: z.string().min(1),
  subjectId: z.string().nullable().optional(),
  date: z.string().min(10),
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
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const sectionId = req.nextUrl.searchParams.get("sectionId");
    const rawSubjectId = req.nextUrl.searchParams.get("subjectId");
    const cleanSubjectId = rawSubjectId && rawSubjectId.trim() ? rawSubjectId.trim() : null;
    const dateStr = req.nextUrl.searchParams.get("date") ?? new Date().toISOString().slice(0, 10);

    if (!sectionId) {
      return NextResponse.json({ error: "sectionId is required" }, { status: 400 });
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
      return {
        studentId: s.id,
        rollNumber: s.rollNumber,
        name: `${s.firstName} ${s.lastName}`,
        admissionNumber: s.admissionNumber,
        status: rec?.status ?? null,
        lateMinutes: rec?.lateMinutes ?? null,
        remarks: rec?.remarks ?? "",
        alertSentAt: rec?.alertSentAt ?? null,
      };
    });

    return NextResponse.json({ roster, date: dateStr, subjectId: cleanSubjectId });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = attendanceBatchSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const { sectionId, subjectId, date, records } = parsed.data;
    const cleanSubjectId = subjectId && subjectId.trim() ? subjectId.trim() : null;
    const section = await prisma.section.findFirst({
      where: { id: sectionId, schoolId },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    const targetDate = new Date(date);
    targetDate.setHours(0, 0, 0, 0);
    const now = new Date();

    const absentAlerts: string[] = [];
    let savedCount = 0;
    let notMarkedCount = 0;

    await prisma.$transaction(async (tx) => {
      for (const r of records) {
        const existingRec = await tx.attendanceRecord.findFirst({
          where: {
            schoolId,
            studentId: r.studentId,
            date: targetDate,
            subjectId: cleanSubjectId,
          },
          select: { id: true },
        });

        if (r.status === null) {
          notMarkedCount++;
          if (existingRec) {
            await tx.attendanceRecord.delete({ where: { id: existingRec.id } });
          }
          continue;
        }

        savedCount++;
        const isAbsent = r.status === AttendanceStatus.ABSENT;
        const lateMins = r.status === AttendanceStatus.LATE ? (r.lateMinutes ?? null) : null;

        if (existingRec) {
          await tx.attendanceRecord.update({
            where: { id: existingRec.id },
            data: {
              status: r.status,
              lateMinutes: lateMins,
              markedById: session.userId,
              remarks: r.remarks,
              ...(isAbsent ? { alertSentAt: now } : {}),
            },
          });
        } else {
          await tx.attendanceRecord.create({
            data: {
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
            },
          });
        }

        if (isAbsent) {
          absentAlerts.push(r.studentId);
        }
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
      notMarkedCount,
      absentAlertCount: absentAlerts.length,
      message:
        absentAlerts.length > 0
          ? `Attendance saved for ${savedCount} student(s). Instant absent alerts dispatched to ${absentAlerts.length} parent(s).`
          : savedCount === 0
            ? "Attendance cleared (all students set to Not Marked)."
            : notMarkedCount > 0
              ? `Attendance saved for ${savedCount} student(s). ${notMarkedCount} student(s) remain Not Marked.`
              : `Attendance saved for all ${savedCount} students.`,
    });
  } catch (err) {
    console.error("Attendance POST error:", err);
    return NextResponse.json({ error: "Failed to save attendance" }, { status: 500 });
  }
}

const modeSchema = z.object({
  attendanceMode: z.enum(["DAILY", "SUBJECT_WISE"]),
});

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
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
