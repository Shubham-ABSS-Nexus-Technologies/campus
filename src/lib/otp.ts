import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { hashPassword, verifyPassword } from "./password";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 15 * 60_000;
export const OTP_MAX_ATTEMPTS = 5;

export type OtpPurpose = "login" | "reset";

export interface PurposeOtpRecord {
  otpHash: string | null;
  expiresAt: Date | null;
  attempts: number;
}

export type OtpVerificationResult =
  | { ok: true }
  | {
      ok: false;
      shouldIncrement: boolean;
      shouldInvalidate: boolean;
      error: string;
    };

/**
 * Generates a cryptographically secure 6-digit numeric OTP in [100000, 999999].
 */
export function generateOtp(): string {
  return String(randomInt(100_000, 1_000_000));
}

/**
 * Generates a cryptographically random 256-bit hex nonce for single-use reset links.
 */
export function generateResetNonce(): string {
  return randomBytes(32).toString("hex");
}

/**
 * Hashes an OTP with Argon2id using the shared password hashing helper.
 */
export async function hashOtp(otp: string): Promise<string> {
  return hashPassword(otp);
}

/**
 * Verifies a 6-digit OTP candidate against a stored Argon2id hash.
 */
export async function verifyOtp(otp: string, storedHash: string): Promise<boolean> {
  if (!/^\d{6}$/.test(otp) || !storedHash) {
    return false;
  }
  return verifyPassword(otp, storedHash);
}

/**
 * Constant-time string comparison for fixed-format secret tokens and nonces.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) {
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

/**
 * Evaluates a purpose-scoped OTP attempt and returns uniform generic failure text
 * across missing, expired, wrong, and locked states.
 */
export async function verifyPurposeScopedOtp(params: {
  candidateOtp: string;
  record: PurposeOtpRecord;
  now?: Date;
  maxAttempts?: number;
}): Promise<OtpVerificationResult> {
  const {
    candidateOtp,
    record,
    now = new Date(),
    maxAttempts = OTP_MAX_ATTEMPTS,
  } = params;

  const genericError = "Invalid or expired OTP.";

  if (!record.otpHash || !record.expiresAt) {
    return {
      ok: false,
      shouldIncrement: false,
      shouldInvalidate: false,
      error: genericError,
    };
  }

  if (record.attempts >= maxAttempts || record.expiresAt <= now) {
    return {
      ok: false,
      shouldIncrement: false,
      shouldInvalidate: true,
      error: genericError,
    };
  }

  const matched = await verifyOtp(candidateOtp, record.otpHash);
  if (matched) {
    return { ok: true };
  }

  const nextAttempts = record.attempts + 1;
  return {
    ok: false,
    shouldIncrement: true,
    shouldInvalidate: nextAttempts >= maxAttempts,
    error: genericError,
  };
}
