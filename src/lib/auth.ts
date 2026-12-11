import { Role } from "@prisma/client";
import { SignJWT, jwtVerify } from "jose";
import { cookies, headers } from "next/headers";

export const SESSION_COOKIE_NAME = "campuscore_session";

export interface RoleAssignmentClaim {
  roleCode: string;
  displayName: string;
  branchId: string | null;
  branchName: string | null;
  permissions: string[];
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: Role;
  schoolId: string | null;
  schoolSlug: string | null;
  schoolName: string | null;
  organizationId?: string | null;
  activeRoleCode?: string;
  activeRoleLabel?: string;
  activePermissions?: string[];
  assignments?: RoleAssignmentClaim[];
}

function getAuthSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ??
    process.env.JWT_SECRET ??
    "campuscore-super-secret-dev-key-change-in-prod-2026";
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getAuthSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionPayload | null> {
  const hdrs = await headers();
  const authHeader = hdrs.get("authorization");
  if (authHeader && /^bearer\s+/i.test(authHeader)) {
    const bearer = authHeader.replace(/^bearer\s+/i, "").trim();
    if (bearer) {
      const verified = await verifySessionToken(bearer);
      if (verified) return verified;
    }
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function requireAuth(allowedRoles?: Role[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new Error("UNAUTHORIZED");
  }
  if (allowedRoles && !allowedRoles.includes(session.role)) {
    throw new Error("FORBIDDEN");
  }
  return session;
}

export function hasActivePermission(session: SessionPayload, permissionKey: string): boolean {
  if (session.role === Role.SUPER_ADMIN || session.role === Role.SCHOOL_ADMIN) {
    return true;
  }
  return session.activePermissions?.includes(permissionKey) ?? false;
}

export async function signShortLivedToken<T extends Record<string, unknown>>(
  payload: T,
  expiresIn = "5m"
): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getAuthSecret());
}

export async function verifyShortLivedToken<T>(token: string): Promise<T | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    return payload as unknown as T;
  } catch {
    return null;
  }
}
