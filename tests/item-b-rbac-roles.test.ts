import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ROLE_PRESETS_25 } from "@/lib/role-presets";
import { createPrismaMock } from "./helpers/prisma-mock";

const { requireAuthMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
}));

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireAuth: requireAuthMock,
  };
});

vi.mock("@/lib/prisma", async () => {
  const { createPrismaMock: makeMock } = await import("./helpers/prisma-mock");
  return {
    prisma: makeMock(),
    assertTenantId: (id: string | null | undefined) => {
      if (!id) throw new Error("TENANT_REQUIRED");
      return id;
    },
  };
});

import { prisma } from "@/lib/prisma";
import { PATCH } from "@/app/api/rbac/roles/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("Item B: roles.configure restriction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.roleDefinition.findMany.mockResolvedValue([]);
    db.user.updateMany.mockResolvedValue({ count: 0 });
    db.auditLog.create.mockResolvedValue({ id: "aud_1" });
  });

  it("removes roles.configure from CENTRAL_ADMIN preset and retains it on OWNER_CHAIRMAN", () => {
    const central = ROLE_PRESETS_25.find((r) => r.code === "CENTRAL_ADMIN");
    const owner = ROLE_PRESETS_25.find((r) => r.code === "OWNER_CHAIRMAN");
    expect(central?.permissions.includes("roles.configure")).toBe(false);
    expect(owner?.permissions.includes("roles.configure")).toBe(true);
  });

  it("denies CENTRAL_ADMIN (403) and allows OWNER_CHAIRMAN (200) on PATCH /api/rbac/roles", async () => {
    requireAuthMock.mockResolvedValue({
      userId: "u_central",
      role: "SCHOOL_ADMIN",
      homeSchoolId: "sch_1",
      schoolId: "sch_1",
      activeRoleCode: "CENTRAL_ADMIN",
      activePermissions: ["org.overview", "roles.configure"],
      assignments: [],
    });

    const denied = await PATCH(
      new NextRequest("http://localhost/api/rbac/roles", {
        method: "PATCH",
        body: JSON.stringify({ action: "APPLY_PRESET", preset: "STANDARD_CBSE" }),
      })
    );
    expect(denied.status).toBe(403);

    requireAuthMock.mockResolvedValue({
      userId: "u_owner",
      role: "SCHOOL_ADMIN",
      homeSchoolId: "sch_1",
      schoolId: "sch_1",
      activeRoleCode: "OWNER_CHAIRMAN",
      activePermissions: ["org.overview", "roles.configure"],
      assignments: [],
    });

    const allowed = await PATCH(
      new NextRequest("http://localhost/api/rbac/roles", {
        method: "PATCH",
        body: JSON.stringify({ action: "APPLY_PRESET", preset: "STANDARD_CBSE" }),
      })
    );
    expect(allowed.status).toBe(200);
  });
});
