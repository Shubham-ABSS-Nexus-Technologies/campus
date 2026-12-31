import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyShortLivedToken,
  type RoleAssignmentClaim,
} from "@/lib/auth";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { getRequestOrigin, getRequestProto } from "@/lib/host";

const ROLE_CODE_HOME: Record<string, string> = {
  OWNER_CHAIRMAN: "/ops/group-overview",
  CEO_DIRECTOR: "/ops/group-overview",
  CENTRAL_ADMIN: "/ops/group-overview",
  HR_MANAGER: "/ops/hr",
  HR_EXECUTIVE: "/ops/hr",
  TPO: "/ops/placements",
  RECEPTIONIST: "/ops/front-desk",
  ADMISSION_OFFICER: "/ops/front-desk",
  WARDEN: "/ops/hostel",
  LAB_ASSISTANT: "/ops/labs",
  NURSE: "/ops/infirmary",
  DRIVER: "/ops/driver",
  LIBRARIAN: "/admin/library",
};

interface ExchangePayload {
  userId: string;
  zone: string;
  tenantSlug: string | null;
}

export async function GET(req: NextRequest) {
  const origin = getRequestOrigin(req.headers);
  const isHttps = getRequestProto(req.headers) === "https";
  const token = req.nextUrl.searchParams.get("token");
  const payload = token
    ? await verifyShortLivedToken<ExchangePayload>(token)
    : null;

  if (!payload?.userId) {
    return NextResponse.redirect(new URL("/login?error=google_auth_failed", origin));
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.userId },
    include: {
      school: true,
      roleAssignments: {
        include: { roleDef: true },
        orderBy: { isPrimary: "desc" },
      },
    },
  });

  if (!user || !user.isActive) {
    return NextResponse.redirect(new URL("/login?error=account_not_found", origin));
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const assignments: RoleAssignmentClaim[] = user.roleAssignments
    .filter((a) => a.roleDef.isEnabled)
    .map((a) => ({
      roleCode: a.roleDef.code,
      displayName: a.roleDef.displayName,
      scope: a.roleDef.scope,
      schoolId: a.schoolId,
      branchId: a.branchId ?? user.schoolId,
      branchName: user.school?.name ?? null,
      permissions: a.roleDef.permissions.filter(
        (p) => !(a.roleDef.code === "CENTRAL_ADMIN" && p === "roles.configure")
      ),
    }));

  const primary = assignments[0];
  const redirectTo =
    (primary && ROLE_CODE_HOME[primary.roleCode]) ?? ROLE_HOME_ROUTE[user.role];

  const sessionToken = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    homeSchoolId: user.schoolId,
    schoolId: user.schoolId,
    schoolSlug: user.school?.slug ?? null,
    schoolName: user.school?.name ?? "CampusCore Platform",
    organizationId: user.school?.organizationId ?? null,
    tokenVersion: user.tokenVersion,
    activeRoleCode: primary?.roleCode ?? user.role,
    activeRoleLabel: primary?.displayName,
    activePermissions: primary?.permissions ?? [],
    assignments,
  });

  const response = NextResponse.redirect(new URL(redirectTo, origin));
  response.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps,
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
