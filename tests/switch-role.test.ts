import { Role } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock } from "./helpers/prisma-mock";

const { getSessionMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
}));

vi.mock("@/lib/prisma", async () => {
  const { createPrismaMock: makeMock } = await import("./helpers/prisma-mock");
  return {
    prisma: makeMock(),
  };
});

vi.mock("@/lib/auth", async () => {
  const actualJwt = await vi.importActual<typeof import("@/lib/jwt")>("@/lib/jwt");
  return {
    SESSION_COOKIE_NAME: actualJwt.SESSION_COOKIE_NAME,
    signSessionToken: actualJwt.signSessionToken,
    getSession: getSessionMock,
  };
});

import { prisma } from "@/lib/prisma";
import { verifySessionToken } from "@/lib/jwt";
import { POST } from "@/app/api/auth/switch-role/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("POST /api/auth/switch-role", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.auditLog.create.mockResolvedValue({ id: "audit_1" });
  });

  function makeReq(body: Record<string, unknown>) {
    return new NextRequest("https://sunrise.campuscore.website/api/auth/switch-role", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        host: "sunrise.campuscore.website",
      },
      body: JSON.stringify(body),
    });
  }

  it("allows a user to switch back to their home branch and issues a session cookie", async () => {
    getSessionMock.mockResolvedValue({
      userId: "user_1",
      email: "admin@brancha.edu",
      name: "Branch A Admin",
      role: Role.SCHOOL_ADMIN,
      homeSchoolId: "branch_a",
      schoolId: "branch_b",
      schoolSlug: "branchb",
      schoolName: "Branch B",
      organizationId: "org_1",
      tokenVersion: 1,
      activeRoleCode: "CEO_DIRECTOR",
    });

    db.user.findUnique.mockResolvedValue({
      id: "user_1",
      email: "admin@brancha.edu",
      name: "Branch A Admin",
      role: Role.SCHOOL_ADMIN,
      schoolId: "branch_a",
      isActive: true,
      tokenVersion: 1,
      school: {
        id: "branch_a",
        name: "Branch A",
        slug: "brancha",
        organizationId: "org_1",
        isActive: true,
      },
      roleAssignments: [
        {
          schoolId: "branch_a",
          branchId: "branch_a",
          school: { id: "branch_a", name: "Branch A", organizationId: "org_1", isActive: true },
          roleDef: {
            code: "CEO_DIRECTOR",
            displayName: "CEO / Director",
            scope: "ORG",
            isEnabled: true,
            permissions: ["org.overview", "fees.collect"],
          },
        },
      ],
    });

    db.school.findUnique.mockResolvedValue({
      id: "branch_a",
      name: "Branch A",
      slug: "brancha",
      organizationId: "org_1",
      isActive: true,
    });

    const res = await POST(makeReq({ branchId: "branch_a" }));
    expect(res.status).toBe(200);

    const cookie = res.cookies.get("campuscore_session");
    expect(cookie?.value).toBeTruthy();
    const decoded = await verifySessionToken(cookie!.value);
    expect(decoded?.schoolId).toBe("branch_a");
    expect(decoded?.schoolSlug).toBe("brancha");
  });

  it("returns 403 and sets no cookie when a branch-scoped user has no assignment in the target branch", async () => {
    getSessionMock.mockResolvedValue({
      userId: "user_2",
      email: "acc@brancha.edu",
      name: "Branch A Accountant",
      role: Role.ACCOUNTANT,
      homeSchoolId: "branch_a",
      schoolId: "branch_a",
      schoolSlug: "brancha",
      schoolName: "Branch A",
      organizationId: "org_1",
      tokenVersion: 1,
      activeRoleCode: "ACCOUNTANT",
    });

    db.user.findUnique.mockResolvedValue({
      id: "user_2",
      email: "acc@brancha.edu",
      name: "Branch A Accountant",
      role: Role.ACCOUNTANT,
      schoolId: "branch_a",
      isActive: true,
      tokenVersion: 1,
      school: {
        id: "branch_a",
        name: "Branch A",
        slug: "brancha",
        organizationId: "org_1",
        isActive: true,
      },
      roleAssignments: [
        {
          schoolId: "branch_a",
          branchId: "branch_a",
          school: { id: "branch_a", name: "Branch A", organizationId: "org_1", isActive: true },
          roleDef: {
            code: "ACCOUNTANT",
            displayName: "Accountant",
            scope: "BRANCH",
            isEnabled: true,
            permissions: ["fees.collect"],
          },
        },
      ],
    });

    db.school.findUnique.mockResolvedValue({
      id: "branch_b",
      name: "Branch B",
      slug: "branchb",
      organizationId: "org_1",
      isActive: true,
    });

    const res = await POST(makeReq({ branchId: "branch_b" }));
    expect(res.status).toBe(403);
    expect(res.cookies.get("campuscore_session")).toBeUndefined();
    expect(db.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          entityType: "SWITCH_BRANCH_DENIED",
          userId: "user_2",
        }),
      })
    );
  });

  it("allows an ORG-scope user to switch to another branch in the same organization with overview permissions", async () => {
    getSessionMock.mockResolvedValue({
      userId: "user_3",
      email: "ceo@group.edu",
      name: "Group CEO",
      role: Role.SCHOOL_ADMIN,
      homeSchoolId: "branch_a",
      schoolId: "branch_a",
      schoolSlug: "brancha",
      schoolName: "Branch A",
      organizationId: "org_1",
      tokenVersion: 1,
      activeRoleCode: "CEO_DIRECTOR",
    });

    db.user.findUnique.mockResolvedValue({
      id: "user_3",
      email: "ceo@group.edu",
      name: "Group CEO",
      role: Role.SCHOOL_ADMIN,
      schoolId: "branch_a",
      isActive: true,
      tokenVersion: 1,
      school: {
        id: "branch_a",
        name: "Branch A",
        slug: "brancha",
        organizationId: "org_1",
        isActive: true,
      },
      roleAssignments: [
        {
          schoolId: "branch_a",
          branchId: "branch_a",
          school: { id: "branch_a", name: "Branch A", organizationId: "org_1", isActive: true },
          roleDef: {
            code: "CEO_DIRECTOR",
            displayName: "CEO / Director",
            scope: "ORG",
            isEnabled: true,
            permissions: ["org.overview", "fees.collect"],
          },
        },
      ],
    });

    db.school.findUnique.mockResolvedValue({
      id: "branch_b",
      name: "Branch B",
      slug: "branchb",
      organizationId: "org_1",
      isActive: true,
    });

    const res = await POST(makeReq({ branchId: "branch_b" }));
    expect(res.status).toBe(200);

    const cookie = res.cookies.get("campuscore_session");
    expect(cookie?.value).toBeTruthy();
    const decoded = await verifySessionToken(cookie!.value);
    expect(decoded?.schoolId).toBe("branch_b");
    expect(decoded?.schoolSlug).toBe("branchb");
    expect(decoded?.activePermissions).toEqual(["org.overview"]);
  });
});
