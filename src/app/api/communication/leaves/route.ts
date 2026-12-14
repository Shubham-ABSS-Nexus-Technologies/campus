import { NextRequest, NextResponse } from "next/server";
import { ApprovalStatus, Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

const leaveSchema = z.object({
  studentId: z.string().optional(),
  fromDate: z.string(),
  toDate: z.string(),
  reason: z.string().min(4),
});

export async function GET() {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);

    const isStaff = session.role === Role.TEACHER || session.role === Role.SCHOOL_ADMIN;
    const leaves = await prisma.leaveApplication.findMany({
      where: {
        schoolId,
        ...(isStaff ? {} : { applicantUserId: session.userId }),
      },
      include: {
        applicant: { select: { name: true } },
        student: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ leaves });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.STUDENT, Role.PARENT, Role.TEACHER]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = leaveSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    let studentId = parsed.data.studentId ?? null;
    if (!studentId && session.role === Role.STUDENT) {
      const stu = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
      });
      studentId = stu?.id ?? null;
    }

    const leave = await prisma.leaveApplication.create({
      data: {
        schoolId,
        applicantUserId: session.userId,
        studentId,
        fromDate: new Date(parsed.data.fromDate),
        toDate: new Date(parsed.data.toDate),
        reason: parsed.data.reason,
      },
    });

    return NextResponse.json({ leave }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit leave" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    if (
      session.role !== Role.TEACHER &&
      session.role !== Role.SCHOOL_ADMIN &&
      !hasActivePermission(session, "hr.manage")
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const { id, status } = await req.json();

    await prisma.leaveApplication.updateMany({
      where: { id, schoolId },
      data: {
        status: status as ApprovalStatus,
        reviewedById: session.userId,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update leave" }, { status: 400 });
  }
}
