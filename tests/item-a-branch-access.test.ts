import { describe, expect, it } from "vitest";
import { assertBranchPermission } from "@/lib/branch-access";
import type { SessionPayload } from "@/lib/jwt";

describe("Item A: assertBranchPermission", () => {
  it("allows an assigned branch user to write in their assigned branch", () => {
    const session: SessionPayload = {
      userId: "u1",
      email: "acc@b.edu",
      name: "Accountant",
      role: "ACCOUNTANT",
      homeSchoolId: "branch_a",
      schoolId: "branch_b",
      schoolSlug: "branchb",
      schoolName: "Branch B",
      activeRoleCode: "ACCOUNTANT",
      activePermissions: ["fees.collect"],
      assignments: [
        {
          roleCode: "ACCOUNTANT",
          displayName: "Accountant",
          scope: "BRANCH",
          schoolId: "branch_b",
          branchId: "branch_b",
          branchName: "Branch B",
          permissions: ["fees.collect"],
        },
      ],
    };

    expect(assertBranchPermission(session, "branch_b", "fees.collect")).toEqual({ ok: true });
  });

  it("allows ORG-scope org.overview cross-branch, but denies cross-branch write permissions (403)", () => {
    const orgSession: SessionPayload = {
      userId: "u2",
      email: "ceo@org.edu",
      name: "CEO",
      role: "SCHOOL_ADMIN",
      homeSchoolId: "branch_a",
      schoolId: "branch_b",
      schoolSlug: "branchb",
      schoolName: "Branch B",
      activeRoleCode: "CEO_DIRECTOR",
      activePermissions: ["org.overview"],
      assignments: [
        {
          roleCode: "CEO_DIRECTOR",
          displayName: "CEO / Director",
          scope: "ORG",
          schoolId: "branch_a",
          branchId: "branch_a",
          branchName: "Branch A",
          permissions: ["org.overview", "fees.collect", "hr.manage"],
        },
      ],
    };

    expect(assertBranchPermission(orgSession, "branch_b", "org.overview")).toEqual({ ok: true });
    expect(assertBranchPermission(orgSession, "branch_b", "fees.collect")).toEqual({
      ok: false,
      status: 403,
      error: "Forbidden",
    });
  });

  it("keeps single-school SCHOOL_ADMIN behavior unchanged in home school", () => {
    const homeAdmin: SessionPayload = {
      userId: "u3",
      email: "admin@a.edu",
      name: "Admin",
      role: "SCHOOL_ADMIN",
      homeSchoolId: "branch_a",
      schoolId: "branch_a",
      schoolSlug: "brancha",
      schoolName: "Branch A",
      activeRoleCode: "PRINCIPAL",
      activePermissions: [],
      assignments: [],
    };

    expect(
      assertBranchPermission(homeAdmin, "branch_a", "fees.collect", {
        allowHomeRoles: ["SCHOOL_ADMIN"],
      })
    ).toEqual({ ok: true });
  });
});
