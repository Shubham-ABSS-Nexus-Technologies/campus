import { NextRequest, NextResponse } from "next/server";
import { GatePassStatus, GatePassType, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertParentOwnsStudent, generateGatePassCode } from "@/lib/guardian-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { sendWhatsAppMessage } from "@/lib/whatsapp";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

const createPassSchema = z.object({
  type: z.enum(["EARLY_LEAVE", "VISITOR", "HOSTEL_OUTPASS"]).optional().default("EARLY_LEAVE"),
  studentId: z.string().trim().max(64).optional(),
  visitorName: z.string().optional(),
  visitorPhone: z.string().optional(),
  purpose: z.string().min(3),
  validHours: z.coerce.number().int().min(1).max(72).default(4),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.PARENT, Role.STUDENT, Role.GATEKEEPER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 60,
      maxLimit: 300,
    });

    const where = {
      schoolId,
      ...(session.role === Role.PARENT || session.role === Role.STUDENT
        ? { requestedById: session.userId }
        : {}),
    };

    const [total, passes] = await Promise.all([
      prisma.gatePass.count({ where }),
      prisma.gatePass.findMany({
        where,
        include: {
          student: { include: { section: { include: { classLevel: true } } } },
          requestedBy: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);

    return NextResponse.json({
      passes,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const canGate =
      session.role === Role.PARENT ||
      session.role === Role.STUDENT ||
      session.role === Role.GATEKEEPER ||
      session.role === Role.SCHOOL_ADMIN ||
      hasActivePermission(session, "gatepass.verify");

    if (!canGate) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const parsed = createPassSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const passType = parsed.data.type as GatePassType;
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
    } else if (session.role === Role.PARENT) {
      if (passType !== GatePassType.VISITOR && !resolvedStudentId) {
        return NextResponse.json({ error: "studentId is required for student passes" }, { status: 400 });
      }
      const ownership = await assertParentOwnsStudent(
        schoolId,
        session.userId,
        resolvedStudentId ?? ""
      );
      if (!ownership.ok) {
        return NextResponse.json({ error: ownership.error }, { status: ownership.status });
      }
      resolvedStudentId = ownership.studentId;
    }

    if (passType !== GatePassType.VISITOR && !resolvedStudentId) {
      return NextResponse.json({ error: "studentId is required for student passes" }, { status: 400 });
    }
    if (passType === GatePassType.VISITOR && !parsed.data.visitorName?.trim()) {
      return NextResponse.json({ error: "Visitor name is required" }, { status: 400 });
    }

    const codePrefix = passType === GatePassType.VISITOR ? "VP" : "GP";
    const validUntil = new Date(Date.now() + parsed.data.validHours * 3600 * 1000);
    let passCode = generateGatePassCode(codePrefix);
    let gatePass = null;

    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        gatePass = await prisma.gatePass.create({
          data: {
            schoolId,
            passCode,
            type: passType,
            studentId: passType === GatePassType.VISITOR ? null : resolvedStudentId,
            visitorName: parsed.data.visitorName?.trim() || null,
            visitorPhone: parsed.data.visitorPhone?.trim() || null,
            purpose: parsed.data.purpose,
            requestedById: session.userId,
            validUntil,
            status: session.role === Role.STUDENT ? GatePassStatus.PENDING : GatePassStatus.APPROVED,
          },
          include: { student: { include: { section: { include: { classLevel: true } } } } },
        });
        break;
      } catch (err) {
        const isUniqueViolation =
          err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
        if (!isUniqueViolation || attempt === 4) {
          throw err;
        }
        passCode = generateGatePassCode(codePrefix);
      }
    }

    if (!gatePass) {
      return NextResponse.json({ error: "Failed to create gate pass" }, { status: 500 });
    }

    try {
      const [reqUser, school] = await Promise.all([
        prisma.user.findUnique({ where: { id: session.userId }, select: { phone: true } }),
        prisma.school.findUnique({ where: { id: schoolId }, select: { name: true, whatsappEnabled: true } }),
      ]);
      if (reqUser?.phone && school && passType !== GatePassType.VISITOR) {
        void sendWhatsAppMessage({
          toPhone: reqUser.phone,
          templateName: "gatepass_approved",
          bodyText: `${school.name}: Gate Pass ${passCode} generated. Show QR at school gate.`,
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
    const session = await requireAuth();
    const canGate =
      session.role === Role.GATEKEEPER ||
      session.role === Role.SCHOOL_ADMIN ||
      hasActivePermission(session, "gatepass.verify");
    if (!canGate) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "TRANSPORT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }
    const body = await req.json();

    if (body.action === "APPROVE" || body.action === "REJECT") {
      const id = String(body.id ?? "");
      const nextStatus = body.action === "APPROVE" ? GatePassStatus.APPROVED : GatePassStatus.REJECTED;
      await prisma.gatePass.updateMany({
        where: { id, schoolId },
        data: { status: nextStatus, verifiedById: session.userId },
      });
      return NextResponse.json({ ok: true, status: nextStatus });
    }

    const rawCode = String(body.passCode ?? "").trim().toUpperCase();
    const pass = await prisma.gatePass.findFirst({
      where: { schoolId, passCode: rawCode },
      include: { student: { include: { section: { include: { classLevel: true } } } } },
    });

    if (!pass) {
      return NextResponse.json({ error: "Invalid QR Gate Pass code" }, { status: 404 });
    }
    if (pass.status === GatePassStatus.REJECTED) {
      return NextResponse.json({ error: "Gate Pass was rejected!" }, { status: 400 });
    }
    if (pass.status === GatePassStatus.PENDING) {
      return NextResponse.json({ error: "Gate Pass is still PENDING approval!" }, { status: 400 });
    }
    if (pass.status === GatePassStatus.USED) {
      return NextResponse.json({ error: "Gate Pass already used!" }, { status: 400 });
    }
    if (new Date(pass.validUntil) < new Date()) {
      await prisma.gatePass.update({ where: { id: pass.id }, data: { status: GatePassStatus.EXPIRED } });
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
        : `Visitor (${pass.visitorPhone || "Walk-in"})`,
    });
  } catch {
    return NextResponse.json({ error: "Verification failed" }, { status: 400 });
  }
}
