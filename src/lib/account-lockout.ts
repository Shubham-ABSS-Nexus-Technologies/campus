import { createHash } from "node:crypto";
import { prisma } from "./prisma";

export const LOCKOUT_MAX_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 15 * 60_000;

export interface LockoutUserLike {
  id: string;
  schoolId: string | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
}

export interface LoginContextMeta {
  ip: string;
  userAgent: string | null;
}

export interface LockoutDbClient {
  $transaction: (ops: Promise<unknown>[]) => Promise<unknown>;
  user: {
    update: (args: {
      where: { id: string };
      data: Record<string, unknown>;
    }) => Promise<unknown>;
  };
  loginActivity: {
    create: (args: {
      data: {
        schoolId: string | null;
        userId: string;
        ipAddress: string;
        userAgent: string | null;
        status: "SUCCESS" | "FAILED" | "LOCKED";
      };
    }) => Promise<unknown>;
  };
}

export type LockCheckResult =
  | { locked: false }
  | { locked: true; minsLeft: number; status: 423; error: string };

/**
 * Checks whether an account's `lockedUntil` timestamp is currently in the future.
 */
export function assertNotLocked(
  user: Pick<LockoutUserLike, "lockedUntil">,
  now = new Date()
): LockCheckResult {
  if (user.lockedUntil && user.lockedUntil > now) {
    const minsLeft = Math.max(
      1,
      Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60_000)
    );
    return {
      locked: true,
      minsLeft,
      status: 423,
      error: `Account temporarily locked due to failed attempts. Try again in ${minsLeft} minute(s).`,
    };
  }
  return { locked: false };
}

/**
 * Derives a non-PII SHA-256 rate-limit bucket key for account email throttling.
 */
export function getMobileAccountRateLimitKey(email: string): string {
  const normalized = email.trim().toLowerCase();
  const digest = createHash("sha256").update(normalized).digest("hex").slice(0, 16);
  return `mobile-auth-acct:${digest}`;
}

export async function recordLockedLoginAttempt(
  user: Pick<LockoutUserLike, "id" | "schoolId">,
  meta: LoginContextMeta,
  db: Pick<LockoutDbClient, "loginActivity"> = prisma as unknown as LockoutDbClient
): Promise<void> {
  await db.loginActivity.create({
    data: {
      schoolId: user.schoolId,
      userId: user.id,
      ipAddress: meta.ip,
      userAgent: meta.userAgent,
      status: "LOCKED",
    },
  });
}

/**
 * Atomically increments failed login counter, locks for 15 minutes at 5 attempts,
 * and logs LoginActivity (FAILED or LOCKED) inside a transaction.
 */
export async function recordFailedLogin(
  user: LockoutUserLike,
  meta: LoginContextMeta,
  db: LockoutDbClient = prisma as unknown as LockoutDbClient,
  now = new Date()
): Promise<{ locked: boolean; status: 401 | 423; error: string }> {
  const nextAttempts = user.failedLoginAttempts + 1;
  const shouldLock = nextAttempts >= LOCKOUT_MAX_ATTEMPTS;

  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: {
        failedLoginAttempts: shouldLock ? 0 : nextAttempts,
        lockedUntil: shouldLock
          ? new Date(now.getTime() + LOCKOUT_DURATION_MS)
          : null,
      },
    }),
    db.loginActivity.create({
      data: {
        schoolId: user.schoolId,
        userId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        status: shouldLock ? "LOCKED" : "FAILED",
      },
    }),
  ]);

  return {
    locked: shouldLock,
    status: shouldLock ? 423 : 401,
    error: shouldLock
      ? "Too many failed attempts. Account locked for 15 minutes."
      : "Invalid email or password.",
  };
}

/**
 * Resets lockout counters, updates `lastLoginAt`, and creates a SUCCESS LoginActivity row.
 */
export async function recordSuccessfulLogin(
  user: Pick<LockoutUserLike, "id" | "schoolId">,
  meta: LoginContextMeta & { upgradedPasswordHash?: string },
  db: LockoutDbClient = prisma as unknown as LockoutDbClient,
  now = new Date()
): Promise<void> {
  await db.$transaction([
    db.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: now,
        failedLoginAttempts: 0,
        lockedUntil: null,
        ...(meta.upgradedPasswordHash
          ? { passwordHash: meta.upgradedPasswordHash }
          : {}),
      },
    }),
    db.loginActivity.create({
      data: {
        schoolId: user.schoolId,
        userId: user.id,
        ipAddress: meta.ip,
        userAgent: meta.userAgent,
        status: "SUCCESS",
      },
    }),
  ]);
}
