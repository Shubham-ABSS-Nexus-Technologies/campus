import type { Role } from "@prisma/client";
import { cookies, headers } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  signShortLivedToken,
  verifyShortLivedToken,
  type RoleAssignmentClaim,
  type SessionPayload,
} from "./jwt";

export {
  SESSION_COOKIE_NAME,
  signSessionToken,
  verifySessionToken,
  signShortLivedToken,
  verifyShortLivedToken,
  type RoleAssignmentClaim,
  type SessionPayload,
};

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
  if (session.role === "SUPER_ADMIN" || session.role === "SCHOOL_ADMIN") {
    return true;
  }
  return session.activePermissions?.includes(permissionKey) ?? false;
}
