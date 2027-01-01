import type { AppRole, RoleAssignmentClaim, SessionPayload } from "./jwt";

export const ORG_LEADERSHIP_ROLE_CODES = new Set([
  "OWNER_CHAIRMAN",
  "CEO_DIRECTOR",
  "CENTRAL_ADMIN",
]);

export interface BranchAssignmentLike {
  roleCode: string;
  displayName?: string;
  scope?: string | null;
  branchId?: string | null;
  schoolId?: string | null;
  organizationId?: string | null;
  permissions?: string[];
}

/**
 * Checks whether a user may switch context into `targetBranchId` within the same organization.
 * Allowed ONLY if:
 *  a) returning to the user's home school (`targetBranchId === homeSchoolId`),
 *  b) user has an active `UserRoleAssignment` in `targetBranchId` (`schoolId === targetBranchId`), or
 *  c) user has an active `ORG`-scoped role definition (`scope === "ORG"`) whose school is in the same organization.
 */
export function canAccessBranch(params: {
  homeSchoolId: string | null;
  targetBranchId: string;
  targetOrgId?: string | null;
  assignments?: BranchAssignmentLike[];
}): boolean {
  const { homeSchoolId, targetBranchId, targetOrgId, assignments = [] } = params;
  if (!targetBranchId) return false;
  if (homeSchoolId && targetBranchId === homeSchoolId) return true;

  return assignments.some(
    (a) =>
      a.schoolId === targetBranchId ||
      (a.scope === "ORG" &&
        (!targetOrgId || !a.organizationId || a.organizationId === targetOrgId))
  );
}

/**
 * Checks whether a specific assignment may remain active in `targetSchoolId`.
 */
export function isAssignmentValidForBranch(
  assignment: BranchAssignmentLike,
  homeSchoolId: string | null,
  targetSchoolId: string | null
): boolean {
  if (!targetSchoolId) return true;
  if (assignment.scope === "ORG") {
    return true;
  }
  const assignmentSchool = assignment.schoolId ?? homeSchoolId;
  return !assignmentSchool || assignmentSchool === targetSchoolId;
}

export interface SwitchDecisionInput {
  userRole: AppRole;
  userIsActive?: boolean;
  homeSchoolId: string | null;
  userOrgId: string | null;
  currentSchoolId: string | null;
  currentActiveRoleCode?: string;
  targetBranch: { id: string; organizationId: string | null; isActive: boolean } | null;
  requestedBranchId?: string;
  requestedRoleCode?: string;
  assignments: BranchAssignmentLike[];
}

export type SwitchDecisionResult =
  | {
      ok: true;
      nextSchoolId: string | null;
      nextRoleCode: string;
      nextRoleLabel?: string;
      nextPermissions: string[];
    }
  | { ok: false; status: 403; error: string };

/**
 * Pure decision function for POST /api/auth/switch-role:
 * verifies same-org branch membership or ORG-level role scope,
 * and recomputes permissions for the target branch rather than copying old token claims.
 */
export function resolveBranchSwitchDecision(input: SwitchDecisionInput): SwitchDecisionResult {
  const {
    userRole,
    userIsActive = true,
    homeSchoolId,
    userOrgId,
    currentSchoolId,
    currentActiveRoleCode,
    targetBranch,
    requestedBranchId,
    requestedRoleCode,
    assignments,
  } = input;

  if (!userIsActive) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  let nextSchoolId = currentSchoolId ?? homeSchoolId;

  if (requestedBranchId) {
    if (!targetBranch || !targetBranch.isActive) {
      return { ok: false, status: 403, error: "Forbidden" };
    }

    const isHomeBranch = Boolean(homeSchoolId && targetBranch.id === homeSchoolId);
    if (!isHomeBranch) {
      if (!userOrgId || targetBranch.organizationId !== userOrgId) {
        return { ok: false, status: 403, error: "Forbidden" };
      }

      if (
        userRole !== "SUPER_ADMIN" &&
        !canAccessBranch({
          homeSchoolId,
          targetBranchId: targetBranch.id,
          targetOrgId: targetBranch.organizationId,
          assignments,
        })
      ) {
        return { ok: false, status: 403, error: "Forbidden" };
      }
    }

    nextSchoolId = targetBranch.id;
  }

  let matched: BranchAssignmentLike | undefined;
  if (requestedRoleCode) {
    matched = assignments.find((a) => a.roleCode === requestedRoleCode);
    if (!matched || !isAssignmentValidForBranch(matched, homeSchoolId, nextSchoolId)) {
      return { ok: false, status: 403, error: "Forbidden" };
    }
  } else {
    const currentMatched = assignments.find(
      (a) =>
        a.roleCode === currentActiveRoleCode &&
        isAssignmentValidForBranch(a, homeSchoolId, nextSchoolId)
    );
    matched =
      currentMatched ??
      assignments.find((a) => isAssignmentValidForBranch(a, homeSchoolId, nextSchoolId));
  }

  const isCrossBranch = Boolean(homeSchoolId && nextSchoolId && nextSchoolId !== homeSchoolId);
  if (userRole !== "SUPER_ADMIN" && isCrossBranch && !matched) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  const nextRoleCode = matched?.roleCode ?? userRole;
  const nextRoleLabel = matched?.displayName;

  // Recompute permissions strictly for `nextSchoolId`:
  // - If user has an assignment in `nextSchoolId` (or is in home school without ORG-only cross-branch restriction),
  //   use DB role permissions (excluding `roles.configure` from CENTRAL_ADMIN).
  // - If user switched cross-branch purely via `scope: ORG` (no `UserRoleAssignment` with `schoolId === nextSchoolId`),
  //   grant ONLY `org.overview` (plus `roles.configure` exclusively for OWNER_CHAIRMAN).
  let nextPermissions: string[] = [];
  if (matched) {
    const hasBranchAssignment = Boolean(nextSchoolId && matched.schoolId === nextSchoolId);
    if (isCrossBranch && !hasBranchAssignment && matched.scope === "ORG") {
      nextPermissions =
        matched.roleCode === "OWNER_CHAIRMAN"
          ? ["org.overview", "roles.configure"]
          : ["org.overview"];
    } else {
      nextPermissions = (matched.permissions ?? []).filter(
        (p) => !(matched.roleCode === "CENTRAL_ADMIN" && p === "roles.configure")
      );
    }
  }

  return {
    ok: true,
    nextSchoolId,
    nextRoleCode,
    nextRoleLabel,
    nextPermissions,
  };
}

export function hasBranchScopedPermission(
  session: SessionPayload | null,
  schoolId: string | null | undefined,
  permission: string,
  options?: { allowHomeRoles?: readonly AppRole[] }
): { ok: true } | { ok: false; status: 401 | 403; error: string } {
  if (!session) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }

  if (session.role === "SUPER_ADMIN") {
    return { ok: true };
  }

  if (!schoolId || session.schoolId !== schoolId) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  // CENTRAL_ADMIN and CEO_DIRECTOR cannot configure RBAC roles.
  if (
    permission === "roles.configure" &&
    (session.activeRoleCode === "CENTRAL_ADMIN" || session.activeRoleCode === "CEO_DIRECTOR")
  ) {
    return { ok: false, status: 403, error: "Forbidden" };
  }

  const homeSchoolId = session.homeSchoolId ?? session.schoolId;
  const isCrossBranch = Boolean(homeSchoolId && schoolId !== homeSchoolId);

  if (isCrossBranch) {
    if (permission === "org.overview") {
      const hasOrgOverview =
        Boolean(session.activePermissions?.includes("org.overview")) ||
        Boolean(session.assignments?.some((a) => a.scope === "ORG"));
      return hasOrgOverview
        ? { ok: true }
        : { ok: false, status: 403, error: "Forbidden" };
    }

    if (permission === "roles.configure" && session.activeRoleCode === "OWNER_CHAIRMAN") {
      return session.activePermissions?.includes("roles.configure")
        ? { ok: true }
        : { ok: false, status: 403, error: "Forbidden" };
    }

    const assignments: RoleAssignmentClaim[] = session.assignments ?? [];
    const hasBranchAssignment = assignments.some(
      (a) =>
        a.schoolId === schoolId &&
        a.permissions.includes(permission) &&
        !(a.roleCode === "CENTRAL_ADMIN" && permission === "roles.configure")
    );
    return hasBranchAssignment && Boolean(session.activePermissions?.includes(permission))
      ? { ok: true }
      : { ok: false, status: 403, error: "Forbidden" };
  }

  // Home school access: preserve single-school SCHOOL_ADMIN and home base roles unless
  // acting under an ORG-level preset that omits the requested permission.
  if (session.activePermissions?.includes(permission)) {
    return { ok: true };
  }

  const activeIsRestrictedOrgPreset = Boolean(
    session.activeRoleCode && ORG_LEADERSHIP_ROLE_CODES.has(session.activeRoleCode)
  );
  if (
    !activeIsRestrictedOrgPreset &&
    options?.allowHomeRoles?.includes(session.role)
  ) {
    return { ok: true };
  }

  return { ok: false, status: 403, error: "Forbidden" };
}

export const assertBranchPermission = hasBranchScopedPermission;
