import { NextRequest, NextResponse } from "next/server";
import { Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { hasActivePermission, requireAuth } from "@/lib/auth";
import { assertBranchPermission } from "@/lib/branch-access";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword, validateNewPassword } from "@/lib/password";
import { generateTempPassword } from "@/lib/temp-password";
import { sendAccountWelcomeEmail } from "@/lib/mail";
import { buildSubdomainUrl, getRequestHost } from "@/lib/host";
import { decryptField, encryptField } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";
import { ROLE_PRESETS_25 } from "@/lib/role-presets";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { findSchoolContactConflict, normalizeEmail } from "@/lib/user-uniqueness";

const createStaffSchema = z.object({
  name: z.string().trim().min(2, "Full Name must be at least 2 characters."),
  email: z.string().trim().email("Please enter a valid email address."),
  phone: z.string().optional(),
  role: z.enum(["TEACHER", "ACCOUNTANT", "GATEKEEPER", "SCHOOL_ADMIN"]).default("TEACHER"),
  roleCode: z.string().optional(),
  password: z.string().trim().max(128).optional().or(z.literal("")),
  employeeCode: z.string().trim().min(2, "Employee Code must be at least 2 characters."),
  designation: z.string().trim().min(2, "Designation must be at least 2 characters."),
  department: z.string().optional(),
  qualification: z.string().optional(),
  basicSalary: z.coerce.number().min(0, "Basic salary cannot be negative.").default(45000),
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

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth();
    const branchCheck = assertBranchPermission(session, session.schoolId, "hr.manage", {
      allowHomeRoles: [Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 100,
      maxLimit: 500,
    });

    const where = { schoolId };
    const [total, staff] = await Promise.all([
      prisma.staffProfile.count({ where }),
      prisma.staffProfile.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, phone: true, role: true, isActive: true } },
          assignedSubjects: { include: { classLevel: true, subject: true } },
          classTeacherOf: { include: { classLevel: true } },
        },
        orderBy: { employeeCode: "asc" },
        skip,
        take: limit,
      }),
    ]);

    const formatted = staff.map((st) => ({
      ...st,
      basicSalary: Number(decryptField(st.salaryEncrypted) ?? "45000"),
      salaryEncrypted: undefined,
    }));

    return NextResponse.json({
      staff: formatted,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth();
    const branchCheck = assertBranchPermission(session, session.schoolId, "hr.manage", {
      allowHomeRoles: [Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const parsed = createStaffSchema.safeParse(await req.json());
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Please complete all required staff fields.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const d = parsed.data;
    const normalizedEmail = normalizeEmail(d.email);
    const trimmedPhone = d.phone?.trim() || null;
    const normalizedCode = d.employeeCode.toUpperCase();

    const [contactConflict, existingCode] = await Promise.all([
      findSchoolContactConflict(prisma, {
        schoolId,
        email: normalizedEmail,
        phone: trimmedPhone,
      }),
      prisma.staffProfile.findUnique({
        where: { schoolId_employeeCode: { schoolId, employeeCode: normalizedCode } },
        select: { id: true },
      }),
    ]);

    if (contactConflict) {
      return NextResponse.json(
        {
          error:
            contactConflict.field === "EMAIL"
              ? `Email "${normalizedEmail}" is already registered in your school (${contactConflict.user.role}). Please use a different email.`
              : `Phone number "${trimmedPhone}" is already registered in your school (${contactConflict.user.role}). Please use a different phone number.`,
        },
        { status: 409 }
      );
    }

    if (existingCode) {
      return NextResponse.json(
        {
          error: `Employee Code "${normalizedCode}" already exists in your school. Please use a new Employee Code.`,
        },
        { status: 409 }
      );
    }

    const suppliedPassword = d.password?.trim() ?? "";
    const passwordSupplied = suppliedPassword.length > 0;
    if (passwordSupplied) {
      const pwCheck = validateNewPassword(suppliedPassword, normalizedEmail);
      if (!pwCheck.ok) {
        return NextResponse.json({ error: pwCheck.error }, { status: 400 });
      }
    }
    const plainPassword = passwordSupplied ? suppliedPassword : generateTempPassword();
    const passwordHash = await hashPassword(plainPassword);
    const resolvedBaseRole = inferBaseRole(d.roleCode, d.role as Role);
    const preset = d.roleCode ? ROLE_PRESETS_25.find((p) => p.code === d.roleCode) : undefined;

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          schoolId,
          name: d.name,
          email: normalizedEmail,
          phone: d.phone?.trim() || null,
          passwordHash,
          mustChangePassword: !passwordSupplied,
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

      const staffProfile = await tx.staffProfile.create({
        data: {
          schoolId,
          userId: user.id,
          employeeCode: normalizedCode,
          designation: d.designation,
          department: d.department?.trim() || null,
          qualification: d.qualification?.trim() || null,
          joiningDate: new Date(),
          salaryEncrypted: encryptField(String(d.basicSalary)),
        },
      });

      return { user, staffProfile };
    });

    await logAudit({
      schoolId,
      userId: session.userId,
      action: "CREATE",
      entityType: "STAFF_PROFILE",
      entityId: created.staffProfile.id,
      newData: {
        employeeCode: normalizedCode,
        designation: d.designation,
        role: resolvedBaseRole,
        roleCode: d.roleCode,
      },
    });

    try {
      const school = await prisma.school.findUnique({
        where: { id: schoolId },
        select: { name: true, slug: true },
      });
      const loginUrl = school
        ? buildSubdomainUrl(school.slug, "/login", getRequestHost(req.headers))
        : undefined;
      await sendAccountWelcomeEmail({
        to: normalizedEmail,
        name: d.name,
        schoolName: school?.name ?? "CampusCore",
        roleLabel: preset?.displayName ?? resolvedBaseRole,
        loginUrl,
        tempPassword: passwordSupplied ? undefined : plainPassword,
      });
    } catch (mailErr) {
      console.error(
        "Non-blocking staff welcome email error:",
        mailErr instanceof Error ? mailErr.message : "unknown_error"
      );
    }

    return NextResponse.json(
      {
        staff: {
          id: created.staffProfile.id,
          userId: created.user.id,
          name: created.user.name,
          email: created.user.email,
          role: created.user.role,
          isActive: created.user.isActive,
          employeeCode: created.staffProfile.employeeCode,
          designation: created.staffProfile.designation,
          qualification: created.staffProfile.qualification ?? "",
          basicSalary: Number(d.basicSalary),
        },
        credentials: {
          email: normalizedEmail,
          roleCode: preset?.displayName ?? resolvedBaseRole,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("POST /api/hr/staff error:", err);
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      const target = String(err.meta?.target ?? "");
      if (target.includes("email")) {
        return NextResponse.json(
          { error: "This email address is already registered in your school. Please use a unique email." },
          { status: 409 }
        );
      }
      if (target.includes("employee_code") || target.includes("employeeCode")) {
        return NextResponse.json(
          { error: "This Employee Code already exists in your school. Please use a unique code." },
          { status: 409 }
        );
      }
    }
    const detail = err instanceof Error ? err.message : "Failed to add staff.";
    return NextResponse.json({ error: detail }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth();
    const branchCheck = assertBranchPermission(session, session.schoolId, "hr.manage", {
      allowHomeRoles: [Role.SCHOOL_ADMIN],
    });
    if (!branchCheck.ok) {
      return NextResponse.json({ error: branchCheck.error }, { status: branchCheck.status });
    }
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.action === "TOGGLE_ACTIVE") {
      const nextActive = Boolean(body.isActive);
      await prisma.user.updateMany({
        where: { id: body.userId, schoolId },
        data: {
          isActive: nextActive,
          tokenVersion: { increment: 1 },
        },
      });
      return NextResponse.json({ ok: true });
    }

    if (body.action === "ASSIGN_SUBJECT") {
      const staffId = String(body.staffId ?? "");
      const classLevelId = String(body.classLevelId ?? "");
      const subjectId = String(body.subjectId ?? "");
      if (!staffId || !classLevelId || !subjectId) {
        return NextResponse.json({ error: "Please select teacher, class, and subject." }, { status: 400 });
      }
      const [validClass, validStaff, validSubject] = await Promise.all([
        prisma.classLevel.findFirst({
          where: { id: classLevelId, schoolId, sections: { some: {} } },
          select: { id: true },
        }),
        prisma.staffProfile.findFirst({ where: { id: staffId, schoolId }, select: { id: true } }),
        prisma.subject.findFirst({ where: { id: subjectId, schoolId }, select: { id: true } }),
      ]);
      if (!validClass) {
        return NextResponse.json(
          { error: "Selected class does not have any active section in your school." },
          { status: 400 }
        );
      }
      if (!validStaff || !validSubject) {
        return NextResponse.json({ error: "Invalid teacher or subject for this school." }, { status: 400 });
      }

      await prisma.classSubject.upsert({
        where: {
          schoolId_classLevelId_subjectId: {
            schoolId,
            classLevelId,
            subjectId,
          },
        },
        update: { teacherId: staffId },
        create: {
          schoolId,
          classLevelId,
          subjectId,
          teacherId: staffId,
        },
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch {
    return NextResponse.json({ error: "Failed to update staff" }, { status: 400 });
  }
}
