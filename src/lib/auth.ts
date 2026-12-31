import type { Role } from "@prisma/client";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { prisma } from "./prisma";
import {
  canAccessBranch,
  hasBranchScopedPermission,
  isAssignmentValidForBranch,
  ORG_LEADERSHIP_ROLE_CODES,
} from "./branch-access";
import {
  SESSION_COOKIE_NAME,
  isSessionVersionValid,
  signSessionToken,
  verifySessionToken,
  signShortLivedToken,
  verifyShortLivedToken,
  type RoleAssignmentClaim,
  type SessionPayload,
} from "./jwt";

export {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  signShortLivedToken,
  verifyShortLivedToken,
  type RoleAssignmentClaim,
  type SessionPayload,
};

const loadLiveAuthUser = cache(async (userId: string) => {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      schoolId: true,
      isActive: true,
      mustChangePassword: true,
      tokenVersion: true,
      school: { select: { name: true, organizationId: true, isActive: true } },
      roleAssignments: {
        where: { roleDef: { isEnabled: true } },
        orderBy: { isPrimary: "desc" },
        select: {
          schoolId: true,
          branchId: true,
          roleDef: {
            select: {
              code: true,
              displayName: true,
              scope: true,
              permissions: true,
            },
          },
        },
      },
    },
  });
});

async function validateLiveSession(verified: SessionPayload): Promise<SessionPayload | null> {
  const user = await loadLiveAuthUser(verified.userId);
  if (
    !user ||
    !user.isActive ||
    user.mustChangePassword ||
    (user.school && !user.school.isActive)
  ) {
    return null;
  }

  // Any password reset, deactivation, or role/preset change increments tokenVersion,
  // immediately invalidating previously issued 7-day JWTs across all workers.
  if (!isSessionVersionValid(user.tokenVersion, verified.tokenVersion)) {
    return null;
  }

  const liveAssignments: RoleAssignmentClaim[] = user.roleAssignments.map((a) => ({
    roleCode: a.roleDef.code,
    displayName: a.roleDef.displayName,
    scope: a.roleDef.scope,
    schoolId: a.schoolId,
    branchId: a.branchId ?? a.schoolId ?? user.schoolId,
    branchName: user.school?.name ?? null,
    permissions: a.roleDef.permissions.filter(
      (p) => !(a.roleDef.code === "CENTRAL_ADMIN" && p === "roles.configure")
    ),
  }));

  const isCrossBranch =
    user.role !== "SUPER_ADMIN" &&
    Boolean(verified.schoolId) &&
    verified.schoolId !== user.schoolId;

  if (
    isCrossBranch &&
    !canAccessBranch({
      homeSchoolId: user.schoolId,
      targetBranchId: verified.schoolId!,
      assignments: liveAssignments,
    })
  ) {
    return null;
  }

  const activeCode = verified.activeRoleCode;
  if (activeCode && activeCode !== user.role) {
    const matched = liveAssignments.find((a) => a.roleCode === activeCode);
    if (!matched || !isAssignmentValidForBranch(matched, user.schoolId, verified.schoolId)) {
      return null;
    }

    const hasBranchAssignment = Boolean(verified.schoolId && matched.schoolId === verified.schoolId);
    const activePermissions =
      isCrossBranch && !hasBranchAssignment && matched.scope === "ORG"
        ? matched.roleCode === "OWNER_CHAIRMAN"
          ? ["org.overview", "roles.configure"]
          : ["org.overview"]
        : matched.permissions;

    return {
      ...verified,
      role: user.role,
      homeSchoolId: user.schoolId,
      organizationId: user.school?.organizationId ?? null,
      tokenVersion: user.tokenVersion,
      activeRoleLabel: matched.displayName,
      activePermissions,
      assignments: liveAssignments,
    };
  }

  if (isCrossBranch) {
    return null;
  }

  return {
    ...verified,
    role: user.role,
    homeSchoolId: user.schoolId,
    organizationId: user.school?.organizationId ?? null,
    tokenVersion: user.tokenVersion,
    assignments: liveAssignments,
  };
}

export async function getSession(): Promise<SessionPayload | null> {
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");
  if (authHeader && /^bearer\s+/i.test(authHeader)) {
    const bearer = authHeader.replace(/^bearer\s+/i, "").trim();
    if (bearer) {
      const verified = await verifySessionToken(bearer);
      if (verified) return validateLiveSession(verified);
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  const verified = await verifySessionToken(token);
  if (!verified) return null;
  return validateLiveSession(verified);
}

export async function requireAuth(allowedRoles?: Role[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export function hasActivePermission(session: SessionPayload, permissionKey: string): boolean {
  if (session.role === "SUPER_ADMIN") {
    return true;
  }
  const homeSchoolId = session.homeSchoolId ?? session.schoolId;
  const isCrossBranch = Boolean(homeSchoolId && session.schoolId && session.schoolId !== homeSchoolId);
  if (isCrossBranch) {
    return hasBranchScopedPermission(session, session.schoolId, permissionKey).ok;
  }
  if (permissionKey === "roles.configure" && session.activeRoleCode === "CENTRAL_ADMIN") {
    return false;
  }
  if (
    session.role === "SCHOOL_ADMIN" &&
    (!session.activeRoleCode || !ORG_LEADERSHIP_ROLE_CODES.has(session.activeRoleCode))
  ) {
    return true;
  }
  return session.activePermissions?.includes(permissionKey) ?? false;
}
