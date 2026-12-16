import { NextRequest, NextResponse } from "next/server";
import { GatePassStatus, GatePassType, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { sendWhatsAppMessage } from "@/lib/whatsapp";

const createPassSchema = z.object({
  studentId: z.string().optional(),
  purpose: z.string().min(3),
  validHours: z.coerce.number().int().min(1).max(24).default(4),
});

export async function GET() {
  try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.GATEKEEPER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);

    const passes = await prisma.gatePass.findMany({
      where: {
        schoolId,
        ...(session.role === Role.PARENT || session.role === Role.STUDENT
          ? { requestedById: session.userId }
          : {}),
      },
      include: {
        student: { include: { section: { include: { classLevel: true } } } },
        requestedBy: { select: { name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({ passes });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = createPassSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    let resolvedStudentId = parsed.data.studentId;
    if (session.role === Role.STUDENT) {
      const stu = await prisma.studentProfile.findFirst({
        where: { schoolId, userId: session.userId },
        select: { id: true },
      });
      if (!stu) {
        return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
      }
      resolvedStudentId = stu.id;
    }
    if (!resolvedStudentId) {
      return NextResponse.json({ error: "studentId is required" }, { status: 400 });
    }

    const passCode = `GP-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    const validUntil = new Date(Date.now() + parsed.data.validHours * 3600 * 1000);

    const gatePass = await prisma.gatePass.create({
      data: {
        schoolId,
        passCode,
        type: GatePassType.EARLY_LEAVE,
        studentId: resolvedStudentId,
        purpose: parsed.data.purpose,
        requestedById: session.userId,
        validUntil,
        status: session.role === Role.STUDENT ? GatePassStatus.PENDING : GatePassStatus.APPROVED,
      },
    });

    try {
      const [reqUser, school] = await Promise.all([
        prisma.user.findUnique({ where: { id: session.userId }, select: { phone: true } }),
        prisma.school.findUnique({ where: { id: schoolId }, select: { name: true, whatsappEnabled: true } }),
      ]);
      if (reqUser?.phone && school) {
        void sendWhatsAppMessage({
          toPhone: reqUser.phone,
          templateName: "gatepass_approved",
          bodyText: `${school.name}: Early-leave Gate Pass ${passCode} approved. Show QR at school gate.`,
          schoolWhatsappEnabled: school.whatsappEnabled,
        });
      }
    } catch {
      // non-blocking
    }

    return NextResponse.json({ gatePass }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create gate pass" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.GATEKEEPER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { passCode } = await req.json();

    const pass = await prisma.gatePass.findFirst({
      where: { schoolId, passCode: String(passCode).trim().toUpperCase() },
      include: { student: { include: { section: { include: { classLevel: true } } } } },
    });

    if (!pass) {
      return NextResponse.json({ error: "Invalid QR Gate Pass code" }, { status: 404 });
    }
    if (pass.status === GatePassStatus.USED) {
      return NextResponse.json({ error: "Gate Pass already used!" }, { status: 400 });
    }
    if (new Date(pass.validUntil) < new Date()) {
      return NextResponse.json({ error: "Gate Pass expired!" }, { status: 400 });
    }

    const updated = await prisma.gatePass.update({
      where: { id: pass.id },
      data: {
        status: GatePassStatus.USED,
        verifiedById: session.userId,
        verifiedAt: new Date(),
      },
    });

    return NextResponse.json({
      verified: true,
      gatePass: updated,
      studentName: pass.student ? `${pass.student.firstName} ${pass.student.lastName}` : pass.visitorName,
      className: pass.student
        ? `${pass.student.section.classLevel.name}-${pass.student.section.name}`
        : "Visitor",
    });
  } catch {
    return NextResponse.json({ error: "Verification failed" }, { status: 400 });
  }
}
