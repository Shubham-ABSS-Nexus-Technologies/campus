import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { decryptField, encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";

const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(["TEACHER", "ACCOUNTANT", "GATEKEEPER", "SCHOOL_ADMIN"]).default("TEACHER"),
  employeeCode: z.string().min(2),
  designation: z.string().min(2),
  department: z.string().optional(),
  qualification: z.string().optional(),
  basicSalary: z.coerce.number().min(0).default(45000),
});

export async function GET() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);

    const staff = await prisma.staffProfile.findMany({
      where: { schoolId },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, role: true, isActive: true } },
        assignedSubjects: { include: { classLevel: true, subject: true } },
        classTeacherOf: { include: { classLevel: true } },
      },
      orderBy: { employeeCode: "asc" },
    });

    const formatted = staff.map((st) => ({
      ...st,
      basicSalary: Number(decryptField(st.salaryEncrypted) ?? "45000"),
      salaryEncrypted: undefined,
    }));

    return NextResponse.json({ staff: formatted });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = createStaffSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const d = parsed.data;
    const passwordHash = await hashPassword("Password@123");

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          schoolId,
          name: d.name,
          email: d.email.toLowerCase(),
          phone: d.phone,
          passwordHash,
          role: d.role as Role,
        },
      });
      return tx.staffProfile.create({
        data: {
          schoolId,
          userId: user.id,
          employeeCode: d.employeeCode.toUpperCase(),
          designation: d.designation,
          department: d.department,
          qualification: d.qualification,
          joiningDate: new Date(),
          salaryEncrypted: encryptField(String(d.basicSalary)),
        },
      });
    });

    await recordAuditLog({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "STAFF_PROFILE",
      entityId: created.id,
      newData: { employeeCode: d.employeeCode, designation: d.designation, role: d.role },
    });

    return NextResponse.json({ staff: created }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to add staff (check duplicate email/code)" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "TOGGLE_ACTIVE") {
      await prisma.user.updateMany({
        where: { id: body.userId, schoolId },
        data: { isActive: Boolean(body.isActive) },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "ASSIGN_SUBJECT") {
      await prisma.classSubject.upsert({
        where: {
          schoolId_classLevelId_subjectId: {
            schoolId,
            classLevelId: body.classLevelId,
            subjectId: body.subjectId,
          },
        },
        update: { teacherId: body.staffId },
        create: {
          schoolId,
          classLevelId: body.classLevelId,
          subjectId: body.subjectId,
          teacherId: body.staffId,
        },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update staff" }, { status: 400 });
  }
}
