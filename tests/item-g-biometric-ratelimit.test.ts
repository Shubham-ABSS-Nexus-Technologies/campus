import { Role } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock } from "./helpers/prisma-mock";

const { requireAuthMock, rlMock } = vi.hoisted(() => ({
  requireAuthMock: vi.fn(),
  rlMock: vi.fn(),
}));

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireAuth: requireAuthMock,
  };
});

vi.mock("@/lib/plan-limits", () => ({
  assertSchoolModuleEnabled: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return {
    ...actual,
    checkDistributedRateLimit: rlMock,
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
import { PATCH } from "@/app/api/integrations/biometric/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("Item G: PATCH /api/integrations/biometric rate limit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({
      userId: "admin_1",
      role: Role.SCHOOL_ADMIN,
      schoolId: "sch_1",
    });
    db.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return (arg as (tx: unknown) => Promise<unknown>)(db);
      return Promise.all(arg as Promise<unknown>[]);
    });
    db.school.update.mockResolvedValue({ id: "sch_1" });
    db.auditLog.create.mockResolvedValue({ id: "aud_1" });
  });

  it("allows rotation within 5/hr limit and returns 429 when exceeded", async () => {
    rlMock.mockResolvedValueOnce({ allowed: true, remaining: 4 });
    const okRes = await PATCH();
    expect(okRes.status).toBe(200);
    expect(rlMock).toHaveBeenCalledWith("bio-rotate:sch_1", 5, 3_600_000);

    rlMock.mockResolvedValueOnce({ allowed: false, remaining: 0 });
    const limitedRes = await PATCH();
    expect(limitedRes.status).toBe(429);
    expect(db.school.update).toHaveBeenCalledTimes(1);
  });
});
