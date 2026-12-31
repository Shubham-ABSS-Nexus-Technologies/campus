import { NextRequest, NextResponse } from "next/server";
import { getSession, signSessionToken, SESSION_COOKIE_NAME, type RoleAssignmentClaim } from "@/lib/auth";
import { canAccessBranch, isAssignmentValidForBranch } from "@/lib/branch-access";
import { prisma } from "@/lib/prisma";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { getRequestHost, getRequestProto } from "@/lib/host";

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

  const body = await req.json().catch(() => ({}));
  const requestedRoleCode =
    typeof body?.roleCode === "string" && body.roleCode.trim() ? body.roleCode.trim() : undefined;
  const requestedBranchId =
    typeof body?.branchId === "string" && body.branchId.trim() ? body.branchId.trim() : undefined;

  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    include: {
      school: { select: { id: true, name: true, slug: true, organizationId: true, isActive: true } },
      roleAssignments: {
        where: { roleDef: { isEnabled: true } },
        include: { roleDef: true },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  if (!user || !user.isActive || (user.school && !user.school.isActive)) {
    return NextResponse.json({ error: "Account inactive or not found." }, { status: 401 });
  }

  const liveAssignments: RoleAssignmentClaim[] = user.roleAssignments.map((a) => ({
    roleCode: a.roleDef.code,
    displayName: a.roleDef.displayName,
    scope: a.roleDef.scope,
    branchId: a.branchId ?? a.schoolId ?? user.schoolId,
    branchName: user.school?.name ?? null,
    permissions: a.roleDef.permissions,
  }));

  let nextSchoolId = session.schoolId ?? user.schoolId;
  let nextSchoolName = session.schoolName ?? user.school?.name ?? "CampusCore Platform";
  let nextSchoolSlug = session.schoolSlug ?? user.school?.slug ?? null;

  if (requestedBranchId && requestedBranchId !== nextSchoolId) {
    const orgId = user.school?.organizationId;
    if (!orgId) {
      return NextResponse.json({ error: "Forbidden: Organization scope unavailable." }, { status: 403 });
    }
    const branch = await prisma.school.findFirst({
      where: { id: requestedBranchId, organizationId: orgId, isActive: true },
      select: { id: true, name: true, slug: true },
    });
    if (!branch) {
      return NextResponse.json({ error: "Branch not found in your organization." }, { status: 404 });
    }
    if (
      user.role !== "SUPER_ADMIN" &&
      !canAccessBranch({
        homeSchoolId: user.schoolId,
        targetBranchId: branch.id,
        assignments: liveAssignments,
      })
    ) {
      return NextResponse.json(
        { error: "Forbidden: You do not have membership or org-leadership access to this branch." },
        { status: 403 }
      );
    }
    nextSchoolId = branch.id;
    nextSchoolName = branch.name;
    nextSchoolSlug = branch.slug;
  }

  let matched: RoleAssignmentClaim | undefined;
  if (requestedRoleCode) {
    matched = liveAssignments.find((a) => a.roleCode === requestedRoleCode);
    if (!matched) {
      return NextResponse.json(
        { error: "Forbidden: Requested role is not assigned or enabled for your account." },
        { status: 403 }
      );
    }
    if (!isAssignmentValidForBranch(matched, user.schoolId, nextSchoolId)) {
      return NextResponse.json(
        { error: "Forbidden: Requested role is not valid for the selected branch." },
        { status: 403 }
      );
    }
  } else {
    const currentMatched = liveAssignments.find(
      (a) =>
        a.roleCode === session.activeRoleCode &&
        isAssignmentValidForBranch(a, user.schoolId, nextSchoolId)
    );
    matched =
      currentMatched ??
      liveAssignments.find((a) => isAssignmentValidForBranch(a, user.schoolId, nextSchoolId));
  }

  if (user.role !== "SUPER_ADMIN" && nextSchoolId !== user.schoolId && !matched) {
    return NextResponse.json(
      { error: "Forbidden: You do not have an active role assignment for this branch." },
      { status: 403 }
    );
  }

  const nextRoleCode = matched?.roleCode ?? user.role;
  const nextRoleLabel = matched?.displayName;
  const nextPermissions = matched?.permissions ?? [];

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    schoolId: nextSchoolId,
    schoolName: nextSchoolName,
    schoolSlug: nextSchoolSlug,
    organizationId: user.school?.organizationId ?? session.organizationId ?? null,
    tokenVersion: user.tokenVersion,
    activeRoleCode: nextRoleCode,
    activeRoleLabel: nextRoleLabel,
    activePermissions: nextPermissions,
    assignments: liveAssignments,
  });

  const redirectTo = ROLE_CODE_HOME[nextRoleCode] ?? ROLE_HOME_ROUTE[user.role];
  const host = getRequestHost(req.headers);
  const response = NextResponse.json({ redirectTo });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" || getRequestProto(req.headers, host) === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
