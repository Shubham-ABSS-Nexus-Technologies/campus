import fs from "node:fs";
import path from "node:path";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
    assertTenantId: (id: string | null | undefined) => id as string,
  };
});

import { prisma } from "@/lib/prisma";
import { generateGatePassCode } from "@/lib/guardian-access";
import { validateNewPassword } from "@/lib/password";
import { POST as selectChildPost } from "@/app/api/parent/select-child/route";
import { PATCH as rbacRolesPatch } from "@/app/api/rbac/roles/route";
import { PATCH as parentsPatch } from "@/app/api/parents/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("Remaining Hardening (Items A-F)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return (arg as (tx: unknown) => Promise<unknown>)(db);
      return Promise.all(arg as Promise<unknown>[]);
    });
    db.auditLog.create.mockResolvedValue({ id: "aud_1" });
    db.user.updateMany.mockResolvedValue({ count: 1 });
  });

  it("Item A: parent/select-child validates studentId with zod (rejects empty or > 64 chars without revealing values)", async () => {
    requireAuthMock.mockResolvedValue({ userId: "p1", role: "PARENT", schoolId: "sch_1" });

    const emptyRes = await selectChildPost(
      new NextRequest("http://localhost/api/parent/select-child", {
        method: "POST",
        body: JSON.stringify({ studentId: "" }),
      })
    );
    expect(emptyRes.status).toBe(400);

    const secretVal = "x".repeat(65);
    const overRes = await selectChildPost(
      new NextRequest("http://localhost/api/parent/select-child", {
        method: "POST",
        body: JSON.stringify({ studentId: secretVal }),
      })
    );
    expect(overRes.status).toBe(400);
    const overJson = (await overRes.json()) as { error: string };
    expect(overJson.error).toContain("studentId");
    expect(overJson.error).not.toContain(secretVal);
  });

  it("Item B: UPDATE_ROLE runs in transaction and increments tokenVersion for assigned users; parents PATCH increments tokenVersion", async () => {
    requireAuthMock.mockResolvedValue({
      userId: "u_owner",
      role: "SCHOOL_ADMIN",
      homeSchoolId: "sch_1",
      schoolId: "sch_1",
      activeRoleCode: "OWNER_CHAIRMAN",
      activePermissions: ["roles.configure"],
      assignments: [],
    });
    db.roleDefinition.updateMany.mockResolvedValue({ count: 1 });

    const roleRes = await rbacRolesPatch(
      new NextRequest("http://localhost/api/rbac/roles", {
        method: "PATCH",
        body: JSON.stringify({
          action: "UPDATE_ROLE",
          roleDefId: "rd_1",
          permissions: ["fees.collect"],
        }),
      })
    );
    expect(roleRes.status).toBe(200);
    expect(db.$transaction).toHaveBeenCalledTimes(1);
    expect(db.user.updateMany).toHaveBeenCalledWith({
      where: { schoolId: "sch_1", roleAssignments: { some: { roleDefId: "rd_1" } } },
      data: { tokenVersion: { increment: 1 } },
    });

    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({ userId: "admin_1", role: "SCHOOL_ADMIN", schoolId: "sch_1" });
    const parRes = await parentsPatch(
      new NextRequest("http://localhost/api/parents", {
        method: "PATCH",
        body: JSON.stringify({ userId: "parent_u_1", isActive: true }),
      })
    );
    expect(parRes.status).toBe(200);
    expect(db.user.updateMany).toHaveBeenCalledWith({
      where: { id: "parent_u_1", schoolId: "sch_1", role: "PARENT" },
      data: { isActive: true, tokenVersion: { increment: 1 } },
    });
  });

  it("Item C: no API route calls in-memory checkRateLimit directly", () => {
    const apiRoot = path.join(process.cwd(), "src/app/api");
    const stack = [apiRoot];
    while (stack.length > 0) {
      const dir = stack.pop()!;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) stack.push(full);
        else if (entry.name.endsWith(".ts")) {
          const content = fs.readFileSync(full, "utf8");
          expect(/\bcheckRateLimit\s*\(/.test(content)).toBe(false);
        }
      }
    }
  });

  it("Item D: forgot-password request step hashes an OTP unconditionally and sends mail asynchronously", () => {
    const src = fs.readFileSync(
      path.join(process.cwd(), "src/app/api/auth/forgot-password/route.ts"),
      "utf8"
    );
    const requestBlock = src.slice(
      src.indexOf('if (step === "request")'),
      src.indexOf('if (step === "reset")')
    );
    expect(requestBlock.indexOf("await hashOtp(")).toBeGreaterThan(-1);
    expect(requestBlock.indexOf("await hashOtp(")).toBeLessThan(
      requestBlock.indexOf("if (user && user.isActive)")
    );
    expect(requestBlock).toContain("void sendEmail(");
  });

  it("Item E: validateNewPassword enforces 8..128 bounds, email mismatch, and common password rejection", () => {
    expect(validateNewPassword("Abc1234", "user@school.edu").ok).toBe(false);
    expect(validateNewPassword("x".repeat(129), "user@school.edu").ok).toBe(false);
    expect(validateNewPassword("USER@school.edu", "user@school.edu").ok).toBe(false);
    expect(validateNewPassword("password123", "user@school.edu").ok).toBe(false);
    expect(validateNewPassword("StrongCampus!9", "user@school.edu").ok).toBe(true);
  });

  it("Item F: generateGatePassCode uses crypto randomInt without ambiguous chars", () => {
    const c1 = generateGatePassCode("GP");
    const c2 = generateGatePassCode("GP");
    expect(c1).toMatch(/^GP-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{10}$/);
    expect(c1).not.toBe(c2);
  });
});
