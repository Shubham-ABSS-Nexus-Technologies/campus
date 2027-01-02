import { Role } from "@prisma/client";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const {
  requireAuthMock,
  mockPrisma,
  sendAccountWelcomeEmailSpy,
} = vi.hoisted(() => {
  const userCreateMock = vi.fn();
  const userFindUniqueMock = vi.fn();
  const parentFindFirstMock = vi.fn();
  const parentCreateMock = vi.fn();
  const studentParentUpsertMock = vi.fn();
  const staffFindUniqueMock = vi.fn();
  const staffCreateMock = vi.fn();
  const roleDefUpsertMock = vi.fn();
  const userRoleCreateMock = vi.fn();
  const schoolFindUniqueMock = vi.fn();

  const prismaObj = {
    $transaction: vi.fn(async (arg: unknown) => {
      if (typeof arg === "function") {
        return (arg as (tx: unknown) => Promise<unknown>)(prismaObj);
      }
      return Promise.all(arg as Promise<unknown>[]);
    }),
    user: {
      findUnique: userFindUniqueMock,
      create: userCreateMock,
    },
    parentProfile: {
      findFirst: parentFindFirstMock,
      create: parentCreateMock,
    },
    studentParent: {
      upsert: studentParentUpsertMock,
    },
    staffProfile: {
      findUnique: staffFindUniqueMock,
      create: staffCreateMock,
    },
    roleDefinition: {
      upsert: roleDefUpsertMock,
    },
    userRoleAssignment: {
      create: userRoleCreateMock,
    },
    school: {
      findUnique: schoolFindUniqueMock,
    },
  };

  return {
    requireAuthMock: vi.fn(),
    mockPrisma: prismaObj,
    sendAccountWelcomeEmailSpy: vi.fn().mockResolvedValue({ ok: true }),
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

vi.mock("@/lib/user-uniqueness", async () => {
  const actual = await vi.importActual<typeof import("@/lib/user-uniqueness")>("@/lib/user-uniqueness");
  return {
    ...actual,
    findSchoolContactConflict: vi.fn().mockResolvedValue(null),
  };
});

vi.mock("@/lib/audit", () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
  recordAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/mail", async () => {
  const actual = await vi.importActual<typeof import("@/lib/mail")>("@/lib/mail");
  return {
    ...actual,
    sendAccountWelcomeEmail: async (params: Parameters<typeof actual.sendAccountWelcomeEmail>[0]) => {
      sendAccountWelcomeEmailSpy(params);
      return actual.sendAccountWelcomeEmail(params);
    },
  };
});

import { POST as parentsPost } from "@/app/api/parents/route";
import { POST as staffPost } from "@/app/api/hr/staff/route";
import { sendAccountWelcomeEmail, sendTenantWelcomeEmail } from "@/lib/mail";

describe("Default password removal across mail, parents, and staff", () => {
  const originalResendKey = process.env.RESEND_API_KEY;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    delete process.env.RESEND_API_KEY;

    requireAuthMock.mockResolvedValue({
      userId: "admin_1",
      email: "admin@school.edu",
      name: "Admin",
      role: Role.SCHOOL_ADMIN,
      schoolId: "sch_1",
      homeSchoolId: "sch_1",
      schoolSlug: "school1",
      schoolName: "Test School",
      activeRoleCode: "SCHOOL_ADMIN",
      activePermissions: ["hr.manage"],
      assignments: [],
    });

    mockPrisma.school.findUnique.mockResolvedValue({
      name: "Test School",
      slug: "school1",
    });
  });

  afterEach(() => {
    if (originalResendKey !== undefined) {
      process.env.RESEND_API_KEY = originalResendKey;
    } else {
      delete process.env.RESEND_API_KEY;
    }
    globalThis.fetch = originalFetch;
  });

  it("welcome emails omit any password line when tempPassword is missing and render it when provided", async () => {
    process.env.RESEND_API_KEY = "test_resend_key";
    const bodies: Array<{ html: string }> = [];
    globalThis.fetch = vi.fn(async (_url, init) => {
      bodies.push(JSON.parse(String(init?.body ?? "{}")));
      return new Response(JSON.stringify({ id: "email_1" }), { status: 200 });
    }) as unknown as typeof fetch;

    await sendTenantWelcomeEmail({
      adminEmail: "principal@school.edu",
      adminName: "Principal",
      schoolName: "Test School",
      subdomainUrl: "https://school1.campuscore.website/login",
    });

    await sendAccountWelcomeEmail({
      to: "staff@school.edu",
      name: "Staff Member",
      schoolName: "Test School",
      roleLabel: "Teacher",
    });

    await sendTenantWelcomeEmail({
      adminEmail: "principal@school.edu",
      adminName: "Principal",
      schoolName: "Test School",
      subdomainUrl: "https://school1.campuscore.website/login",
      tempPassword: "Xk9mP2qR7vLn",
    });

    expect(bodies).toHaveLength(3);
    expect(bodies[0].html).not.toMatch(/Temporary Password/i);
    expect(bodies[1].html).not.toMatch(/Temporary Password/i);
    expect(bodies[2].html).toContain("Temporary Password:");
    expect(bodies[2].html).toContain("Xk9mP2qR7vLn");
  });

  it("POST /api/parents generates a random temporary password, forces mustChangePassword, sends welcome email, and omits password from response", async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: "usr_p1",
      ...data,
    }));
    mockPrisma.parentProfile.findFirst.mockResolvedValue(null);
    mockPrisma.parentProfile.create.mockImplementation(async ({ data }) => ({
      id: "par_1",
      ...data,
    }));

    const req = new NextRequest("http://localhost:3000/api/parents", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Parent One",
        email: "parent1@example.com",
        phone: "9876543210",
      }),
    });

    const res = await parentsPost(req);
    expect(res.status).toBe(201);
    const body = await res.json();
    expect(JSON.stringify(body)).not.toMatch(/password/i);

    const createCall = mockPrisma.user.create.mock.calls[0]?.[0];
    expect(createCall.data.mustChangePassword).toBe(true);
    expect(typeof createCall.data.passwordHash).toBe("string");
    expect(createCall.data.passwordHash).toMatch(/^\$argon2id\$/);

    expect(sendAccountWelcomeEmailSpy).toHaveBeenCalledTimes(1);
    const emailArg = sendAccountWelcomeEmailSpy.mock.calls[0]?.[0];
    expect(emailArg.to).toBe("parent1@example.com");
    expect(emailArg.tempPassword).toHaveLength(12);
  });

  it("POST /api/hr/staff enforces validateNewPassword (min 8) when provided and uses random tempPassword + mustChangePassword when blank", async () => {
    mockPrisma.staffProfile.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: "usr_s1",
      isActive: true,
      ...data,
    }));
    mockPrisma.roleDefinition.upsert.mockResolvedValue({ id: "rd_1" });
    mockPrisma.userRoleAssignment.create.mockResolvedValue({ id: "ura_1" });
    mockPrisma.staffProfile.create.mockImplementation(async ({ data }) => ({
      id: "stf_1",
      ...data,
    }));

    const shortPwReq = new NextRequest("http://localhost:3000/api/hr/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Teacher A",
        email: "teacher.a@school.edu",
        employeeCode: "EMP001",
        designation: "Teacher",
        password: "short7",
      }),
    });
    const shortRes = await staffPost(shortPwReq);
    expect(shortRes.status).toBe(400);

    const blankPwReq = new NextRequest("http://localhost:3000/api/hr/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Teacher B",
        email: "teacher.b@school.edu",
        employeeCode: "EMP002",
        designation: "Teacher",
        password: "",
      }),
    });
    const blankRes = await staffPost(blankPwReq);
    expect(blankRes.status).toBe(201);
    const blankBody = await blankRes.json();
    expect(blankBody.credentials).toEqual({
      email: "teacher.b@school.edu",
      roleCode: "TEACHER",
    });
    expect(blankBody.credentials.password).toBeUndefined();

    const userCreateCall = mockPrisma.user.create.mock.calls[0]?.[0];
    expect(userCreateCall.data.mustChangePassword).toBe(true);
    expect(sendAccountWelcomeEmailSpy).toHaveBeenCalledTimes(1);
    expect(sendAccountWelcomeEmailSpy.mock.calls[0]?.[0].tempPassword).toHaveLength(12);

    vi.clearAllMocks();
    mockPrisma.staffProfile.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: "usr_s2",
      isActive: true,
      ...data,
    }));
    mockPrisma.staffProfile.create.mockImplementation(async ({ data }) => ({
      id: "stf_2",
      ...data,
    }));
    mockPrisma.school.findUnique.mockResolvedValue({
      name: "Test School",
      slug: "school1",
    });

    const customPwReq = new NextRequest("http://localhost:3000/api/hr/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Teacher C",
        email: "teacher.c@school.edu",
        employeeCode: "EMP003",
        designation: "Teacher",
        password: "CustomStrongPass#2027",
      }),
    });
    const customRes = await staffPost(customPwReq);
    expect(customRes.status).toBe(201);
    const customBody = await customRes.json();
    expect(customBody.credentials.password).toBeUndefined();
    expect(mockPrisma.user.create.mock.calls[0]?.[0].data.mustChangePassword).toBe(false);
    expect(sendAccountWelcomeEmailSpy.mock.calls[0]?.[0].tempPassword).toBeUndefined();
  });
});
