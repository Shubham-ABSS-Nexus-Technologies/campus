import { Role } from "@prisma/client";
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
import { GET } from "@/app/api/transport/gps/route";

const db = prisma as unknown as ReturnType<typeof createPrismaMock>;

describe("Item C: GET /api/transport/gps driver privacy", () => {
  const fullRoute = {
    id: "rt_1",
    routeName: "North Route",
    vehicleNumber: "DL-01-XY-9999",
    driverName: "Ramesh Kumar",
    driverPhone: "+919876543210",
    latitude: 28.61,
    longitude: 77.21,
    speed: 30,
    currentStop: "Gate 1",
    tripStatus: "IN_TRANSIT",
    gpsUpdatedAt: new Date("2027-01-01T08:00:00Z"),
    createdAt: new Date("2026-01-01T08:00:00Z"),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    db.school.findUnique.mockResolvedValue({ showDriverDetailsToParents: false });
    db.busRoute.findMany.mockResolvedValue([fullRoute]);
  });

  it("returns full driver fields for SCHOOL_ADMIN", async () => {
    requireAuthMock.mockResolvedValue({
      userId: "admin_1",
      role: Role.SCHOOL_ADMIN,
      schoolId: "sch_1",
      homeSchoolId: "sch_1",
    });

    const res = await GET();
    expect(res.status).toBe(200);
    const body = (await res.json()) as { routes: Array<Record<string, unknown>> };
    expect(body.routes[0].driverPhone).toBe("+919876543210");
    expect(body.routes[0].driverName).toBe("Ramesh Kumar");
    expect(body.routes[0].vehicleNumber).toBe("DL-01-XY-9999");
  });

  it("omits driverName, driverPhone, and vehicleNumber for PARENT and STUDENT", async () => {
    for (const role of [Role.PARENT, Role.STUDENT]) {
      requireAuthMock.mockResolvedValue({
        userId: "u_rider",
        role,
        schoolId: "sch_1",
        homeSchoolId: "sch_1",
      });

      const res = await GET();
      expect(res.status).toBe(200);
      const body = (await res.json()) as { routes: Array<Record<string, unknown>> };
      expect(body.routes[0].driverPhone).toBeUndefined();
      expect(body.routes[0].driverName).toBeUndefined();
      expect(body.routes[0].vehicleNumber).toBeUndefined();
      expect(body.routes[0].routeName).toBe("North Route");
      expect(body.routes[0].tripStatus).toBe("IN_TRANSIT");
    }
  });
});
