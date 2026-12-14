import { NextRequest, NextResponse } from "next/server";
import { getSession, signSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { getRequestProto } from "@/lib/host";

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

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { roleCode, branchId } = await req.json();
  let nextSchoolId = session.schoolId;
  let nextSchoolName = session.schoolName;
  let nextSchoolSlug = session.schoolSlug;

  if (branchId && session.organizationId) {
    const branch = await prisma.school.findFirst({
      where: { id: branchId, organizationId: session.organizationId },
    });
    if (branch) {
      nextSchoolId = branch.id;
      nextSchoolName = branch.name;
      nextSchoolSlug = branch.slug;
    }
  }

  const matched = session.assignments?.find((a) => a.roleCode === roleCode);
  const nextRoleCode = matched?.roleCode ?? session.activeRoleCode ?? session.role;
  const nextRoleLabel = matched?.displayName ?? session.activeRoleLabel;
  const nextPermissions = matched?.permissions ?? session.activePermissions ?? [];

  const token = await signSessionToken({
    ...session,
    schoolId: nextSchoolId,
    schoolName: nextSchoolName,
    schoolSlug: nextSchoolSlug,
    activeRoleCode: nextRoleCode,
    activeRoleLabel: nextRoleLabel,
    activePermissions: nextPermissions,
  });

  const redirectTo = ROLE_CODE_HOME[nextRoleCode] ?? ROLE_HOME_ROUTE[session.role];
  const response = NextResponse.json({ redirectTo });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: getRequestProto(req.headers) === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
