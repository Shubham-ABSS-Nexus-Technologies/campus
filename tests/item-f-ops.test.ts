import { Role } from "@prisma/client";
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

vi.mock("@/lib/plan-limits", () => ({
  assertSchoolModuleEnabled: vi.fn().mockResolvedValue({ ok: true }),
}));

vi.mock("@/lib/prisma", async () => {
  const { createPrismaMock: makeMock } = await import("./helpers/prisma-mock");
  return {
    prisma: makeMock(),
    assertTenantId: (id: string | null | undefined) => id as string,
  };
});

import { prisma } from "@/lib/prisma";
import { POST as hostelPost } from "@/app/api/ops/hostel/route";
import { DELETE as frontDeskDelete, POST as frontDeskPost } from "@/app/api/ops/front-desk/route";
import { POST as placementsPost } from "@/app/api/ops/placements/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("Item F: Ops routes hardening", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    db.$transaction.mockImplementation(async (arg: unknown) => {
      if (typeof arg === "function") return (arg as (tx: unknown) => Promise<unknown>)(db);
      return Promise.all(arg as Promise<unknown>[]);
    });
    requireAuthMock.mockResolvedValue({
      userId: "admin_1",
      role: Role.SCHOOL_ADMIN,
      schoolId: "sch_1",
      homeSchoolId: "sch_1",
      activePermissions: ["hostel.manage", "frontdesk.manage", "placements.manage"],
    });
  });

  it("ops/hostel ALLOCATE returns 409 when active transport exists without removeTransport, and removes + audits when true", async () => {
    db.hostelRoom.findFirst.mockResolvedValue({ id: "rm_1" });
    db.hostelRoom.updateMany.mockResolvedValue({ count: 1 });
    db.studentProfile.findFirst.mockResolvedValue({ id: "stu_1" });
    db.studentTransport.findMany.mockResolvedValue([{ id: "st_1", routeId: "rt_1" }]);
    db.studentTransport.deleteMany.mockResolvedValue({ count: 1 });
    db.hostelAllocation.create.mockResolvedValue({ id: "ha_1" });
    db.auditLog.create.mockResolvedValue({ id: "aud_1" });

    const conflict = await hostelPost(
      new NextRequest("http://localhost/api/ops/hostel", {
        method: "POST",
        body: JSON.stringify({ action: "ALLOCATE", roomId: "rm_1", studentId: "stu_1" }),
      })
    );
    expect(conflict.status).toBe(409);
    expect(db.studentTransport.deleteMany).not.toHaveBeenCalled();

    const ok = await hostelPost(
      new NextRequest("http://localhost/api/ops/hostel", {
        method: "POST",
        body: JSON.stringify({
          action: "ALLOCATE",
          roomId: "rm_1",
          studentId: "stu_1",
          removeTransport: true,
        }),
      })
    );
    expect(ok.status).toBe(201);
    expect(db.studentTransport.deleteMany).toHaveBeenCalledTimes(1);
    expect(db.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ entityType: "STUDENT_TRANSPORT_REMOVED" }),
      })
    );
  });

  it("ops/front-desk validates phone/visitorName (400) and audits DELETE without visitor PII", async () => {
    const badPhone = await frontDeskPost(
      new NextRequest("http://localhost/api/ops/front-desk", {
        method: "POST",
        body: JSON.stringify({
          visitorName: "Amit Sharma",
          phone: "123",
          purpose: "Fee query",
          personToMeet: "Accountant",
        }),
      })
    );
    expect(badPhone.status).toBe(400);

    db.visitorLog.findFirst.mockResolvedValue({ id: "vl_1" });
    db.visitorLog.deleteMany.mockResolvedValue({ count: 1 });
    db.auditLog.create.mockResolvedValue({ id: "aud_2" });

    const delRes = await frontDeskDelete(
      new NextRequest("http://localhost/api/ops/front-desk?id=vl_1", { method: "DELETE" })
    );
    expect(delRes.status).toBe(200);
    const auditCall = db.auditLog.create.mock.calls[0]?.[0]?.data as Record<string, unknown>;
    expect(auditCall.entityType).toBe("VISITOR_LOG");
    expect(JSON.stringify(auditCall)).not.toContain("visitorName");
    expect(JSON.stringify(auditCall)).not.toContain("phone");
  });

  it("ops/placements rejects past deadlines with 400 and creates drives with future dates", async () => {
    const past = await placementsPost(
      new NextRequest("http://localhost/api/ops/placements", {
        method: "POST",
        body: JSON.stringify({
          companyName: "Acme Corp",
          roleTitle: "Software Engineer",
          packageText: "8 LPA",
          eligibility: "B.Tech CS >= 7.0 CGPA",
          deadline: "2020-01-01",
        }),
      })
    );
    expect(past.status).toBe(400);

    db.placementDrive.create.mockResolvedValue({ id: "drv_1" });
    const future = await placementsPost(
      new NextRequest("http://localhost/api/ops/placements", {
        method: "POST",
        body: JSON.stringify({
          companyName: "Acme Corp",
          roleTitle: "Software Engineer",
          packageText: "8 LPA",
          eligibility: "B.Tech CS >= 7.0 CGPA",
          deadline: "2030-01-15",
        }),
      })
    );
    expect(future.status).toBe(201);
  });
});
