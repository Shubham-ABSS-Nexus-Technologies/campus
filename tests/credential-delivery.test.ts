import { CredentialDeliveryMode, DeliveryChannel, DeliveryStatus, Role } from "@prisma/client";
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAuthMock,
  sendAccountWelcomeEmailMock,
  sendTenantWelcomeEmailMock,
  sendWhatsAppMessageMock,
  mockPrisma,
} = vi.hoisted(() => {
  const prismaObj = {
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: unknown) => Promise<unknown>)(prismaObj);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
    section: { findFirst: vi.fn() },
    school: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    user: { create: vi.fn(), count: vi.fn() },
    studentProfile: {
      aggregate: vi.fn(),
      count: vi.fn(),
      create: vi.fn(),
    },
    admissionEnquiry: { updateMany: vi.fn() },
    credentialDeliveryLog: {
      createMany: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
    importCredentialBatch: { create: vi.fn() },
  };
  return {
    requireAuthMock: vi.fn(),
    sendAccountWelcomeEmailMock: vi.fn(),
    sendTenantWelcomeEmailMock: vi.fn(),
    sendWhatsAppMessageMock: vi.fn(),
    mockPrisma: prismaObj,
  };
});

vi.mock("@/lib/auth", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth")>("@/lib/auth");
  return {
    ...actual,
    requireAuth: requireAuthMock,
  };
});

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
  assertTenantId: (id: string | null | undefined) => id as string,
}));

vi.mock("@/lib/plan-limits", async () => {
  const actual = await vi.importActual<typeof import("@/lib/plan-limits")>("@/lib/plan-limits");
  return {
    ...actual,
    checkStudentSeatLimit: vi.fn().mockResolvedValue({ allowed: true, message: "OK" }),
  };
});

vi.mock("@/lib/user-uniqueness", async () => {
  const actual = await vi.importActual<typeof import("@/lib/user-uniqueness")>("@/lib/user-uniqueness");
  return {
    ...actual,
    findSchoolContactConflict: vi.fn().mockResolvedValue(null),
  };
});

vi.mock("@/lib/fee-billing", () => ({
  generateScheduleInvoices: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/school-defaults", () => ({
  provisionSchoolDefaults: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/tenant-cache", () => ({
  invalidateTenantCache: vi.fn(),
}));

vi.mock("@/lib/audit", () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
  recordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/mail", () => ({
  sendAccountWelcomeEmail: sendAccountWelcomeEmailMock,
  sendTenantWelcomeEmail: sendTenantWelcomeEmailMock,
}));

vi.mock("@/lib/whatsapp", () => ({
  sendWhatsAppMessage: sendWhatsAppMessageMock,
}));

import { POST as enrollPost } from "@/app/api/admissions/enroll/route";
import { GET as deliveryReportsGet } from "@/app/api/admissions/delivery-reports/route";
import { POST as schoolsPost } from "@/app/api/schools/route";

describe("Student enrollment delivery modes, failed reports & school welcome email rules", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAuthMock.mockResolvedValue({
      userId: "admin_1",
      email: "admin@school.edu",
      name: "Admin",
      role: Role.SCHOOL_ADMIN,
      schoolId: "sch_1",
      homeSchoolId: "sch_1",
      schoolSlug: "testschool",
      schoolName: "Test School",
      activeRoleCode: "SCHOOL_ADMIN",
      activePermissions: ["admissions.manage"],
      assignments: [],
    });

    mockPrisma.section.findFirst.mockResolvedValue({
      id: "sec_1",
      academicYearId: "ay_1",
    });
    mockPrisma.studentProfile.aggregate.mockResolvedValue({ _max: { rollNumber: 4 } });
    mockPrisma.studentProfile.count.mockResolvedValue(4);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: "usr_stu_1",
      ...data,
    }));
    mockPrisma.studentProfile.create.mockImplementation(async ({ data }) => ({
      id: "stu_1",
      ...data,
    }));
    mockPrisma.credentialDeliveryLog.createMany.mockResolvedValue({ count: 1 });
  });

  it("sets mustChangePassword, sends Email + WhatsApp when mode is BOTH, and records failed WhatsApp when phone is missing", async () => {
    mockPrisma.school.findUnique.mockResolvedValue({
      name: "Test School",
      slug: "testschool",
      credentialDeliveryMode: CredentialDeliveryMode.BOTH,
    });
    sendAccountWelcomeEmailMock.mockResolvedValue({ ok: true, skipped: false });

    const req = new NextRequest("http://localhost:3000/api/admissions/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId: "sec_1",
        firstName: "Aarav",
        lastName: "Sharma",
        email: "aarav@example.com",
        phone: "",
        dob: "2014-06-15",
        gender: "MALE",
      }),
    });

    const res = await enrollPost(req);
    expect(res.status).toBe(201);
    const body = await res.json();

    expect(JSON.stringify(body)).not.toMatch(/Demo@123/i);
    expect(body.deliveryReport.mode).toBe(CredentialDeliveryMode.BOTH);
    expect(body.deliveryReport.email.status).toBe(DeliveryStatus.SENT);
    expect(body.deliveryReport.whatsapp.status).toBe(DeliveryStatus.FAILED);
    expect(body.deliveryReport.whatsapp.errorReason).toMatch(/Missing or invalid WhatsApp/i);

    const userCreate = mockPrisma.user.create.mock.calls[0]?.[0];
    expect(userCreate.data.mustChangePassword).toBe(true);
    expect(userCreate.data.passwordHash).toMatch(/^\$argon2id\$/);

    expect(sendAccountWelcomeEmailMock).toHaveBeenCalledTimes(1);
    expect(sendAccountWelcomeEmailMock.mock.calls[0]?.[0].tempPassword).toHaveLength(12);
    expect(sendWhatsAppMessageMock).not.toHaveBeenCalled();

    const logCall = mockPrisma.credentialDeliveryLog.createMany.mock.calls[0]?.[0];
    expect(logCall.data).toHaveLength(2);
    expect(JSON.stringify(logCall.data)).not.toContain(
      sendAccountWelcomeEmailMock.mock.calls[0]?.[0].tempPassword
    );
  });

  it("uses WHATSAPP-only delivery mode without calling email when Super Admin sets WHATSAPP", async () => {
    mockPrisma.school.findUnique.mockResolvedValue({
      name: "Test School",
      slug: "testschool",
      credentialDeliveryMode: CredentialDeliveryMode.WHATSAPP,
    });
    sendWhatsAppMessageMock.mockResolvedValue({ ok: true, skipped: false });

    const req = new NextRequest("http://localhost:3000/api/admissions/enroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sectionId: "sec_1",
        firstName: "Meera",
        lastName: "Nair",
        email: "meera@example.com",
        phone: "9876543210",
        dob: "2014-05-10",
        gender: "FEMALE",
      }),
    });

    const res = await enrollPost(req);
    expect(res.status).toBe(201);
    const body = await res.json();

    expect(body.deliveryReport.email).toBeNull();
    expect(body.deliveryReport.whatsapp.status).toBe(DeliveryStatus.SENT);
    expect(sendAccountWelcomeEmailMock).not.toHaveBeenCalled();
    expect(sendWhatsAppMessageMock).toHaveBeenCalledTimes(1);
    expect(sendWhatsAppMessageMock.mock.calls[0]?.[0].toPhone).toBe("919876543210");
  });

  it("GET /api/admissions/delivery-reports returns separate failed Email and failed WhatsApp lists and blocks unauthorized roles", async () => {
    requireAuthMock.mockResolvedValueOnce({
      userId: "stu_1",
      role: Role.STUDENT,
      schoolId: "sch_1",
      activePermissions: [],
    });
    const forbiddenRes = await deliveryReportsGet(
      new NextRequest("http://localhost:3000/api/admissions/delivery-reports")
    );
    expect(forbiddenRes.status).toBe(403);

    mockPrisma.school.findUnique.mockResolvedValue({
      credentialDeliveryMode: CredentialDeliveryMode.BOTH,
    });
    mockPrisma.credentialDeliveryLog.findMany
      .mockResolvedValueOnce([{ id: "e1", channel: DeliveryChannel.EMAIL, status: DeliveryStatus.FAILED }])
      .mockResolvedValueOnce([{ id: "w1", channel: DeliveryChannel.WHATSAPP, status: DeliveryStatus.FAILED }]);
    mockPrisma.credentialDeliveryLog.count.mockResolvedValue(1);

    const okRes = await deliveryReportsGet(
      new NextRequest("http://localhost:3000/api/admissions/delivery-reports")
    );
    expect(okRes.status).toBe(200);
    const data = await okRes.json();
    expect(data.failedEmails).toHaveLength(1);
    expect(data.failedWhatsapps).toHaveLength(1);
  });

  it("POST /api/schools omits tempPassword from welcome email when adminPassword is manually supplied", async () => {
    requireAuthMock.mockResolvedValue({
      userId: "sa_1",
      role: Role.SUPER_ADMIN,
      schoolId: null,
    });
    mockPrisma.school.findUnique.mockResolvedValue(null);
    mockPrisma.school.create.mockImplementation(async ({ data }) => ({
      id: "sch_new",
      ...data,
    }));
    mockPrisma.importCredentialBatch.create.mockResolvedValue({ id: "batch_1" });
    sendTenantWelcomeEmailMock.mockResolvedValue({ ok: true, skipped: false });

    const req = new NextRequest("http://localhost:3000/api/schools", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Sunrise Academy",
        slug: "sunriseacademy",
        email: "office@sunriseacademy.in",
        phone: "9876543210",
        adminName: "Principal",
        adminEmail: "principal@sunriseacademy.in",
        adminPassword: "SuppliedStrong#Password99",
        credentialDeliveryMode: "WHATSAPP",
      }),
    });

    const res = await schoolsPost(req);
    expect(res.status).toBe(201);
    expect(mockPrisma.school.create.mock.calls[0]?.[0].data.credentialDeliveryMode).toBe(
      CredentialDeliveryMode.WHATSAPP
    );
    expect(mockPrisma.school.create.mock.calls[0]?.[0].data.whatsappEnabled).toBe(true);
    expect(sendTenantWelcomeEmailMock).toHaveBeenCalledTimes(1);
    expect(sendTenantWelcomeEmailMock.mock.calls[0]?.[0].tempPassword).toBeUndefined();
  });
});
