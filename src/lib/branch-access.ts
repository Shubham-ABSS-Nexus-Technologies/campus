export const ORG_LEADERSHIP_ROLE_CODES = new Set([
  "OWNER_CHAIRMAN",
  "CEO_DIRECTOR",
  "CENTRAL_ADMIN",
]);

export interface BranchAssignmentLike {
  roleCode: string;
  scope?: string | null;
  branchId?: string | null;
  schoolId?: string | null;
}

/**
 * Checks whether a user may switch context into `targetBranchId` within the same organization.
 * Only users with an ORG-scoped leadership role (OWNER_CHAIRMAN / CEO_DIRECTOR / CENTRAL_ADMIN),
 * users returning to their home schoolId, or users explicitly assigned to that branch are allowed.
 */
export function canAccessBranch(params: {
  homeSchoolId: string | null;
  targetBranchId: string;
  assignments?: BranchAssignmentLike[];
}): boolean {
  const { homeSchoolId, targetBranchId, assignments = [] } = params;
  if (!targetBranchId) return false;
  if (homeSchoolId && targetBranchId === homeSchoolId) return true;

  return assignments.some(
    (a) =>
      a.scope === "ORG" ||
      ORG_LEADERSHIP_ROLE_CODES.has(a.roleCode) ||
      a.branchId === targetBranchId ||
      a.schoolId === targetBranchId
  );
}

/**
 * Checks whether a specific assignment is valid to activate on `targetSchoolId`.
 */
export function isAssignmentValidForBranch(
  assignment: BranchAssignmentLike,
  homeSchoolId: string | null,
  targetSchoolId: string | null
): boolean {
  if (!targetSchoolId) return true;
  if (assignment.scope === "ORG" || ORG_LEADERSHIP_ROLE_CODES.has(assignment.roleCode)) {
    return true;
  }
  const effectiveBranch = assignment.branchId ?? assignment.schoolId ?? homeSchoolId;
  return !effectiveBranch || effectiveBranch === targetSchoolId;
}
