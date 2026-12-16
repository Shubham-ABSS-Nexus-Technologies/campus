import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { decryptField, encryptField } from "@/lib/crypto";
import { recordAuditLog } from "@/lib/audit";
import { ROLE_PRESETS_25 } from "@/lib/role-presets";

const createStaffSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  role: z.enum(["TEACHER", "ACCOUNTANT", "GATEKEEPER", "SCHOOL_ADMIN"]).default("TEACHER"),
  roleCode: z.string().optional(),
  password: z.string().min(6).optional().or(z.literal("")),
  employeeCode: z.string().min(2),
  designation: z.string().min(2),
  department: z.string().optional(),
  qualification: z.string().optional(),
  basicSalary: z.coerce.number().min(0).default(45000),
});

function inferBaseRole(roleCode?: string, fallback: Role = Role.TEACHER): Role {
  if (!roleCode) return fallback;
  if (roleCode === "ACCOUNTANT") return Role.ACCOUNTANT;
  if (roleCode === "SECURITY_SUPPORT") return Role.GATEKEEPER;
  if (
    ["PRINCIPAL", "BRANCH_ADMIN", "OWNER_CHAIRMAN", "CEO_DIRECTOR", "CENTRAL_ADMIN", "HR_MANAGER", "TPO"].includes(
      roleCode
    )
  ) {
    return Role.SCHOOL_ADMIN;
  }
  return Role.TEACHER;
}

export async function GET() {
  try {
    const session = await requireAuth();
    if (!hasActivePermission(session, "hr.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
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
    const session = await requireAuth();
    if (!hasActivePermission(session, "hr.manage")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = createStaffSchema.safeParse(await req.json());
    if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

    const d = parsed.data;
    const plainPassword = d.password && d.password.trim().length >= 6 ? d.password.trim() : "Password@123";
    const passwordHash = await hashPassword(plainPassword);
    const resolvedBaseRole = inferBaseRole(d.roleCode, d.role as Role);
    const preset = d.roleCode ? ROLE_PRESETS_25.find((p) => p.code === d.roleCode) : undefined;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          schoolId,
          name: d.name,
          email: d.email.toLowerCase(),
          phone: d.phone,
          passwordHash,
          role: resolvedBaseRole,
        },
      });

      if (preset) {
        const rd = await tx.roleDefinition.upsert({
          where: { schoolId_code: { schoolId, code: preset.code } },
          update: { isEnabled: true },
          create: {
            schoolId,
            code: preset.code,
            displayName: preset.displayName,
            tier: preset.tier,
            scope: preset.scope,
            permissions: preset.permissions,
            isEnabled: true,
          },
        });
        await tx.userRoleAssignment.create({
          data: {
            schoolId,
            userId: user.id,
            roleDefId: rd.id,
            branchId: schoolId,
            isPrimary: true,
          },
        });
      }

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
      newData: { employeeCode: d.employeeCode, designation: d.designation, role: resolvedBaseRole, roleCode: d.roleCode },
    });

    return NextResponse.json(
      {
        staff: created,
        credentials: {
          email: d.email.toLowerCase(),
          password: plainPassword,
          roleCode: preset?.displayName ?? resolvedBaseRole,
        },
      },
      { status: 201 }
    );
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
