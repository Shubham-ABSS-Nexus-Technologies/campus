import { NextRequest, NextResponse } from "next/server";
import { AuditAction } from "@prisma/client";
import { z } from "zod";
import { getSession, signSessionToken, SESSION_COOKIE_NAME, type RoleAssignmentClaim } from "@/lib/auth";
import { resolveBranchSwitchDecision, type BranchAssignmentLike } from "@/lib/branch-access";
import { logAudit, recordAuditLog } from "@/lib/audit";
import { prisma } from "@/lib/prisma";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { getRequestHost, getRequestProto } from "@/lib/host";

const switchRoleSchema = z.object({
  roleCode: z.string().trim().min(1).max(64).optional(),
  branchId: z.string().trim().min(1).max(64).optional(),
});

const ROLE_CODE_HOME: Record<string, string> = {
  OWNER_CHAIRMAN: "/ops/group-overview",
  CEO_DIRECTOR: "/ops/group-overview",
  CENTRAL_ADMIN: "/ops/group-overview",
  HR_MANAGER: "/ops/hr",
  HR_EXECUTIVE: "/ops/hr",
  TPO: "/ops/placements",
  RECEPTIONIST: "/ops/front-desk",
  ADMISSION_OFFICER: "/ops/front-desk",
  WARDEN: "/ops/hostel",
  LAB_ASSISTANT: "/ops/labs",
  NURSE: "/ops/infirmary",
  DRIVER: "/ops/driver",
  LIBRARIAN: "/admin/library",
};

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = switchRoleSchema.safeParse(rawBody ?? {});
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { roleCode: requestedRoleCode, branchId: requestedBranchId } = parsed.data;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      school: { select: { id: true, name: true, slug: true, organizationId: true, isActive: true } },
      roleAssignments: {
        where: { roleDef: { isEnabled: true } },
        include: {
          roleDef: true,
          school: { select: { id: true, name: true, organizationId: true, isActive: true } },
        },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const currentSchoolId = session.schoolId ?? user.schoolId;

  if (!user.isActive || (user.school && !user.school.isActive)) {
    if (requestedBranchId) {
      await logAudit({
        schoolId: currentSchoolId ?? user.schoolId ?? null,
        userId: user.id,
        action: AuditAction.OVERRIDE,
        entityType: "SWITCH_BRANCH_DENIED",
        entityId: user.id,
        newData: {
          action: "SWITCH_BRANCH_DENIED",
          userId: user.id,
          targetBranchId: requestedBranchId,
        },
      });
    }
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const decisionAssignments: BranchAssignmentLike[] = user.roleAssignments.map((a) => ({
    roleCode: a.roleDef.code,
    displayName: a.roleDef.displayName,
    scope: a.roleDef.scope,
    schoolId: a.schoolId,
    branchId: a.branchId ?? a.schoolId ?? user.schoolId,
    organizationId: a.school?.organizationId ?? user.school?.organizationId ?? null,
    permissions: a.roleDef.permissions.filter(
      (p) => !(a.roleDef.code === "CENTRAL_ADMIN" && p === "roles.configure")
    ),
  }));

  const liveAssignments: RoleAssignmentClaim[] = user.roleAssignments.map((a) => ({
    roleCode: a.roleDef.code,
    displayName: a.roleDef.displayName,
    scope: a.roleDef.scope,
    schoolId: a.schoolId,
    branchId: a.branchId ?? a.schoolId ?? user.schoolId,
    branchName: a.school?.name ?? user.school?.name ?? null,
    permissions: a.roleDef.permissions.filter(
      (p) => !(a.roleDef.code === "CENTRAL_ADMIN" && p === "roles.configure")
    ),
  }));

  const targetBranch = requestedBranchId
    ? await prisma.school.findUnique({
        where: { id: requestedBranchId },
        select: { id: true, name: true, slug: true, organizationId: true, isActive: true },
      })
    : null;

  const decision = resolveBranchSwitchDecision({
    userRole: user.role,
    userIsActive: user.isActive,
    homeSchoolId: user.schoolId,
    userOrgId: user.school?.organizationId ?? null,
    currentSchoolId,
    currentActiveRoleCode: session.activeRoleCode,
    targetBranch,
    requestedBranchId,
    requestedRoleCode,
    assignments: decisionAssignments,
  });

  if (!decision.ok) {
    await logAudit({
      schoolId: currentSchoolId ?? user.schoolId ?? null,
      userId: user.id,
      action: AuditAction.OVERRIDE,
      entityType: "SWITCH_BRANCH_DENIED",
      entityId: user.id,
      newData: {
        action: "SWITCH_BRANCH_DENIED",
        userId: user.id,
        targetBranchId: requestedBranchId ?? null,
      },
    });
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const nextSchoolId = decision.nextSchoolId;
  const resolvedSchool =
    nextSchoolId && targetBranch && targetBranch.id === nextSchoolId
      ? targetBranch
      : nextSchoolId && nextSchoolId === user.school?.id
      ? user.school
      : nextSchoolId
      ? await prisma.school.findUnique({
          where: { id: nextSchoolId },
          select: { id: true, name: true, slug: true },
        })
      : null;

  const nextSchoolName = resolvedSchool?.name ?? "CampusCore Platform";
  const nextSchoolSlug = resolvedSchool?.slug ?? null;

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    homeSchoolId: user.schoolId,
    schoolId: nextSchoolId,
    schoolName: nextSchoolName,
    schoolSlug: nextSchoolSlug,
    organizationId: user.school?.organizationId ?? null,
    tokenVersion: user.tokenVersion,
    activeRoleCode: decision.nextRoleCode,
    activeRoleLabel: decision.nextRoleLabel,
    activePermissions: decision.nextPermissions,
    assignments: liveAssignments,
  });

  const redirectTo = ROLE_CODE_HOME[decision.nextRoleCode] ?? ROLE_HOME_ROUTE[user.role];
  const host = getRequestHost(req.headers);
  const response = NextResponse.json({ redirectTo });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" || getRequestProto(req.headers, host) === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  // Switch performs no DB mutations; log after setting the cookie so audit failures never break switching.
  if (nextSchoolId) {
    try {
      await recordAuditLog({
        schoolId: nextSchoolId,
        userId: user.id,
        action: AuditAction.UPDATE,
        entityType: "SESSION",
        entityId: user.id,
        newData: {
          action: "SWITCH_BRANCH",
          fromSchoolId: currentSchoolId ?? null,
          toSchoolId: nextSchoolId,
        },
      });
    } catch {
      // Best-effort audit logging must not break an authenticated session switch.
    }
  }

  return response;
}
