import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifyShortLivedToken,
  type RoleAssignmentClaim,
} from "@/lib/auth";
import { ROLE_HOME_ROUTE } from "@/lib/rbac";
import { hashPassword, validateNewPassword, verifyPassword } from "@/lib/password";
import { getRequestProto } from "@/lib/host";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

interface PasswordChangePayload {
  userId: string;
  purpose: string;
}

const changePasswordSchema = z.object({
  token: z.string().min(1, "Password change session expired. Please sign in again."),
  newPassword: z.string(),
});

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
  try {
    const ip = getClientIp(req.headers);
    const rl = await checkDistributedRateLimit(`change-pw:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = changePasswordSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Password change session expired. Please sign in again." },
        { status: 400 }
      );
    }

    const payload = await verifyShortLivedToken<PasswordChangePayload>(parsed.data.token);
    if (!payload?.userId || payload.purpose !== "password_change_required") {
      return NextResponse.json(
        { error: "Password change session expired. Please sign in again." },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
      include: {
        school: true,
        roleAssignments: {
          where: { roleDef: { isEnabled: true } },
          include: { roleDef: true },
          orderBy: { isPrimary: "desc" },
        },
      },
    });

    if (
      !user ||
      !user.isActive ||
      !user.mustChangePassword ||
      (user.school && !user.school.isActive)
    ) {
      return NextResponse.json(
        { error: "Password change session expired. Please sign in again." },
        { status: 400 }
      );
    }

    const pwCheck = validateNewPassword(parsed.data.newPassword, user.email);
    if (!pwCheck.ok) {
      return NextResponse.json({ error: pwCheck.error }, { status: 400 });
    }

    const sameAsCurrent = await verifyPassword(parsed.data.newPassword, user.passwordHash);
    if (sameAsCurrent) {
      return NextResponse.json(
        { error: "New password must be different from your temporary password." },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(parsed.data.newPassword);
    const nextTokenVersion = user.tokenVersion + 1;

    const updated = await prisma.user.updateMany({
      where: {
        id: user.id,
        isActive: true,
        mustChangePassword: true,
      },
      data: {
        passwordHash,
        mustChangePassword: false,
        passwordResetNonce: null,
        resetOtpHash: null,
        resetOtpExpiresAt: null,
        resetOtpAttempts: 0,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
        tokenVersion: { increment: 1 },
      },
    });

    if (updated.count === 0) {
      return NextResponse.json(
        { error: "Password change session expired. Please sign in again." },
        { status: 400 }
      );
    }

    const assignments: RoleAssignmentClaim[] = user.roleAssignments.map((a) => ({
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
      tokenVersion: nextTokenVersion,
      activeRoleCode: primary?.roleCode ?? user.role,
      activeRoleLabel: primary?.displayName,
      activePermissions: primary?.permissions ?? [],
      assignments,
    });

    const res = NextResponse.json({ ok: true, redirectTo });
    res.cookies.set(SESSION_COOKIE_NAME, sessionToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: getRequestProto(req.headers) === "https",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch {
    return NextResponse.json({ error: "Failed to change password." }, { status: 400 });
  }
}
