import { Role } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock } from "./helpers/prisma-mock";

const { requireAuthMock, getParentLinkedStudentsMock, getTeacherAccessScopeMock } = vi.hoisted(
  () => ({
    requireAuthMock: vi.fn(),
    getParentLinkedStudentsMock: vi.fn(),
    getTeacherAccessScopeMock: vi.fn(),
  })
);

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireAuth: requireAuthMock,
  };
});

vi.mock("@/lib/guardian-access", async () => {
  const actual = await vi.importActual<typeof import("@/lib/guardian-access")>(
    "@/lib/guardian-access"
  );
  return {
    ...actual,
    getParentLinkedStudents: getParentLinkedStudentsMock,
  };
});

vi.mock("@/lib/security", async () => {
  const actual = await vi.importActual<typeof import("@/lib/security")>("@/lib/security");
  return {
    ...actual,
    getTeacherAccessScope: getTeacherAccessScopeMock,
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
import { GET } from "@/app/api/communication/homework/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("Item D: GET /api/communication/homework section scoping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.homework.count.mockResolvedValue(1);
    db.homework.findMany.mockResolvedValue([{ id: "hw_1", title: "Algebra" }]);
  });

  function makeReq() {
    return new NextRequest("http://localhost/api/communication/homework");
  }

  it("scopes STUDENT to own section and returns empty list when student has no section", async () => {
    requireAuthMock.mockResolvedValue({ userId: "stu_1", role: Role.STUDENT, schoolId: "sch_1" });
    db.studentProfile.findFirst.mockResolvedValueOnce({ sectionId: "sec_5a" });

    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    expect(db.homework.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { schoolId: "sch_1", sectionId: "sec_5a" },
      })
    );

    vi.clearAllMocks();
    db.studentProfile.findFirst.mockResolvedValueOnce({ sectionId: null });
    const emptyRes = await GET(makeReq());
    expect(emptyRes.status).toBe(200);
    const body = (await emptyRes.json()) as { homeworks: unknown[] };
    expect(body.homeworks).toEqual([]);
    expect(db.homework.findMany).not.toHaveBeenCalled();
  });

  it("scopes PARENT to linked children's sections via guardian-access", async () => {
    requireAuthMock.mockResolvedValue({ userId: "par_1", role: Role.PARENT, schoolId: "sch_1" });
    getParentLinkedStudentsMock.mockResolvedValue([
      { studentId: "c1", sectionId: "sec_2a" },
      { studentId: "c2", sectionId: "sec_4b" },
    ]);

    const res = await GET(makeReq());
    expect(res.status).toBe(200);
    expect(db.homework.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { schoolId: "sch_1", sectionId: { in: ["sec_2a", "sec_4b"] } },
      })
    );
  });

  it("scopes TEACHER to assigned sections + own created homework and denies GATEKEEPER (403)", async () => {
    requireAuthMock.mockResolvedValue({ userId: "tch_1", role: Role.TEACHER, schoolId: "sch_1" });
    getTeacherAccessScopeMock.mockResolvedValue({
      staffId: "stf_1",
      assignedSectionIds: new Set(["sec_8a"]),
    });

    const teacherRes = await GET(makeReq());
    expect(teacherRes.status).toBe(200);
    expect(db.homework.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          schoolId: "sch_1",
          OR: [{ sectionId: { in: ["sec_8a"] } }, { teacherId: "stf_1" }],
        },
      })
    );

    requireAuthMock.mockResolvedValue({
      userId: "gate_1",
      role: Role.GATEKEEPER,
      schoolId: "sch_1",
    });
    const gateRes = await GET(makeReq());
    expect(gateRes.status).toBe(403);
  });
});
