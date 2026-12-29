import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getCachedSchoolById } from "@/lib/tenant-cache";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.STUDENT, Role.SCHOOL_ADMIN, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.type === "create_elective") {
      if (session.role !== Role.SCHOOL_ADMIN && session.role !== Role.TEACHER) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const school = await getCachedSchoolById(schoolId);
      if (school && !school.hasCourseRegistration) {
        return NextResponse.json({ error: "Course registration is not enabled for this institution." }, { status: 403 });
      }
      const course = await prisma.electiveCourse.create({
        data: {
          schoolId,
          code: String(body.code).trim().toUpperCase(),
          title: String(body.title).trim(),
          credits: Number(body.credits) || 4,
          facultyName: String(body.facultyName || "Faculty").trim(),
          seatLimit: Number(body.seatLimit) || 60,
          semester: String(body.semester || "Sem 4").trim(),
        },
      });
      return NextResponse.json({ course }, { status: 201 });
    }

    if (body.type === "create_drive") {
      if (session.role !== Role.SCHOOL_ADMIN) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
      const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
      if (!modCheck.ok) {
        return NextResponse.json({ error: modCheck.error }, { status: 403 });
      }
      const drive = await prisma.placementDrive.create({
        data: {
          schoolId,
          companyName: String(body.companyName).trim(),
          roleTitle: String(body.roleTitle).trim(),
          packageText: String(body.packageText).trim(),
          eligibility: String(body.eligibility).trim(),
          deadline: new Date(body.deadline),
        },
      });
      return NextResponse.json({ drive }, { status: 201 });
    }

    // Student actions
    if (session.role !== Role.STUDENT) {
      return NextResponse.json({ error: "Only students can enroll or apply" }, { status: 403 });
    }

    const student = await prisma.studentProfile.findFirst({
      where: { schoolId, userId: session.userId },
      select: { id: true },
    });
    if (!student) {
      return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
    }

    if (body.type === "toggle_elective") {
      const school = await getCachedSchoolById(schoolId);
      if (school && !school.hasCourseRegistration) {
        return NextResponse.json({ error: "Elective course registration is not enabled." }, { status: 403 });
      }
      const courseId = String(body.courseId ?? "");
      const existing = await prisma.courseEnrollment.findUnique({
        where: { courseId_studentId: { courseId, studentId: student.id } },
      });
      if (existing) {
        await prisma.courseEnrollment.delete({ where: { id: existing.id } });
        return NextResponse.json({ enrolled: false });
      }

      const course = await prisma.electiveCourse.findFirst({
        where: { id: courseId, schoolId },
        include: { _count: { select: { enrollments: true } } },
      });
      if (!course) {
        return NextResponse.json({ error: "Course not found" }, { status: 404 });
      }
      if (course._count.enrollments >= course.seatLimit) {
        return NextResponse.json({ error: "Seat limit reached for this elective." }, { status: 400 });
      }

      await prisma.courseEnrollment.create({
        data: { schoolId, courseId, studentId: student.id },
      });
      return NextResponse.json({ enrolled: true });
    }

    if (body.type === "apply_drive") {
      const modCheck = await assertSchoolModuleEnabled(schoolId, "PLACEMENTS");
      if (!modCheck.ok) {
        return NextResponse.json({ error: modCheck.error }, { status: 403 });
      }
      const driveId = String(body.driveId ?? "");
      const drive = await prisma.placementDrive.findFirst({
        where: { id: driveId, schoolId, isActive: true },
      });
      if (!drive) {
        return NextResponse.json({ error: "Placement drive not found" }, { status: 404 });
      }
      const application = await prisma.placementApplication.upsert({
        where: { driveId_studentId: { driveId, studentId: student.id } },
        update: {},
        create: { schoolId, driveId, studentId: student.id, status: "APPLIED" },
      });
      return NextResponse.json({ application });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Request failed" }, { status: 400 });
  }
}
