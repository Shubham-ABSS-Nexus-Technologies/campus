import { NextRequest, NextResponse } from "next/server";
import { ApprovalStatus, Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { sendEmail } from "@/lib/email";
import { logAudit } from "@/lib/audit";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { getTeacherAccessScope } from "@/lib/security";

const leaveSchema = z.object({
  studentId: z.string().optional(),
  fromDate: z.string(),
  toDate: z.string(),
  reason: z.string().min(4),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 50,
      maxLimit: 300,
    });

    let where: Record<string, unknown> = { schoolId, applicantUserId: session.userId };
    if (session.role === Role.SCHOOL_ADMIN || hasActivePermission(session, "hr.manage")) {
      where = { schoolId };
    } else if (session.role === Role.TEACHER) {
      const scope = await getTeacherAccessScope(schoolId, session.userId);
      const assignedSectionIds = Array.from(scope.assignedSectionIds);
      where = {
        schoolId,
        OR: [
          { applicantUserId: session.userId },
          ...(assignedSectionIds.length > 0
            ? [{ student: { is: { sectionId: { in: assignedSectionIds } } } }]
            : []),
        ],
      };
    }

    const [total, leaves] = await Promise.all([
      prisma.leaveApplication.count({ where }),
      prisma.leaveApplication.findMany({
        where,
        include: {
          applicant: { select: { name: true } },
          student: true,
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      leaves,
      pagination: buildPaginationMeta(page, limit, total),
    });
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

    const existing = await prisma.leaveApplication.findFirst({
      where: { id: String(id ?? ""), schoolId },
      include: { applicant: { select: { email: true, name: true } } },
    });
    if (!existing) {
      return NextResponse.json({ error: "Leave request not found." }, { status: 404 });
    }

    const canManageStaffHr =
      session.role === Role.SCHOOL_ADMIN || hasActivePermission(session, "hr.manage");

    if (existing.applicantUserId === session.userId) {
      return NextResponse.json(
        { error: "Security Alert: You cannot approve or reject your own leave application." },
        { status: 403 }
      );
    }

    if (!canManageStaffHr && !existing.studentId) {
      return NextResponse.json(
        { error: "Forbidden: Teachers can only approve student leave requests, not staff leaves." },
        { status: 403 }
      );
    }

    await prisma.leaveApplication.updateMany({
      where: { id: existing.id, schoolId },
      data: {
        status: status as ApprovalStatus,
        reviewedById: session.userId,
      },
    });

    if (existing?.applicant?.email) {
      void sendEmail({
        to: existing.applicant.email,
        subject: `Leave Application ${status}`,
        html: `<p>Dear <strong>${existing.applicant.name}</strong>,</p><p>Your leave request (${existing.fromDate.toISOString().slice(0, 10)} to ${existing.toDate.toISOString().slice(0, 10)}) has been <strong>${status}</strong>.</p>`,
      });
    }

    void logAudit({
      schoolId,
      userId: session.userId,
      action: "UPDATE",
      entityType: "LEAVE_STATUS_UPDATED",
      entityId: String(id),
      newData: { status },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update leave" }, { status: 400 });
  }
}
