import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE_NAME = "campuscore_session";

export type AppRole =
  | "SUPER_ADMIN"
  | "SCHOOL_ADMIN"
  | "TEACHER"
  | "STUDENT"
  | "PARENT"
  | "ACCOUNTANT"
  | "GATEKEEPER";

export interface RoleAssignmentClaim {
  roleCode: string;
  displayName: string;
  scope?: string;
  schoolId?: string | null;
  branchId: string | null;
  branchName: string | null;
  permissions: string[];
}

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: AppRole;
  homeSchoolId?: string | null;
  schoolId: string | null;
  schoolSlug: string | null;
  schoolName: string | null;
  organizationId?: string | null;
  tokenVersion?: number;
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

export function isSessionVersionValid(
  dbTokenVersion: number,
  claimTokenVersion?: number | null
): boolean {
  return dbTokenVersion === (claimTokenVersion ?? 1);
}
