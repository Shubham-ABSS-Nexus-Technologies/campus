import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock } from "./helpers/prisma-mock";

vi.mock("@/lib/prisma", async () => {
  const { createPrismaMock: makeMock } = await import("./helpers/prisma-mock");
  return {
    prisma: makeMock(),
  };
});

import { prisma } from "@/lib/prisma";
import { assertParentOwnsStudent } from "@/lib/guardian-access";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("assertParentOwnsStudent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns ok: true when the student belongs to the requesting parent in the same school", async () => {
    db.parentProfile.findFirst.mockResolvedValue({
      id: "pp_1",
      children: [{ studentId: "stu_own" }],
    });

    const result = await assertParentOwnsStudent("sch_1", "parent_user_1", "stu_own");

    expect(result).toEqual({ ok: true, studentId: "stu_own" });
    expect(db.parentProfile.findFirst).toHaveBeenCalledWith({
      where: { schoolId: "sch_1", userId: "parent_user_1" },
      select: {
        id: true,
        children: {
          where: { schoolId: "sch_1", studentId: "stu_own" },
          select: { studentId: true },
          take: 1,
        },
      },
    });
  });

  it("returns ok: false (403) when student is in the same school but not linked to the parent", async () => {
    db.parentProfile.findFirst.mockResolvedValue({
      id: "pp_1",
      children: [],
    });

    const result = await assertParentOwnsStudent("sch_1", "parent_user_1", "stu_other");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
    }
  });

  it("returns ok: false (403) when the student belongs to another school", async () => {
    db.parentProfile.findFirst.mockResolvedValue(null);

    const result = await assertParentOwnsStudent("sch_2", "parent_user_1", "stu_own");

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(403);
    }
    expect(db.parentProfile.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { schoolId: "sch_2", userId: "parent_user_1" },
      })
    );
  });
});
