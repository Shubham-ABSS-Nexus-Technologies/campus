import crypto from "node:crypto";

/**
 * Generates a new raw biometric integration API key (32 random bytes base64url)
 * alongside its SHA-256 hex digest and 6-character display prefix.
 */
export function generateBiometricApiKey(): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
} {
  const rawKey = crypto.randomBytes(32).toString("base64url");
  return {
    rawKey,
    keyHash: hashBiometricApiKey(rawKey),
    keyPrefix: rawKey.slice(0, 6),
  };
}

/**
 * SHA-256 hex digest used for at-rest biometric API key storage & lookup.
 */
export function hashBiometricApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey, "utf8").digest("hex");
}

/**
 * Constant-time verification comparing SHA-256(incomingRawKey) against `storedHashHex`.
 */
export function verifyBiometricApiKey(
  incomingRawKey: string | null | undefined,
  storedHashHex: string | null | undefined
): boolean {
  if (!incomingRawKey || !storedHashHex) {
    return false;
  }
  const incomingBuf = Buffer.from(hashBiometricApiKey(incomingRawKey), "utf8");
  const storedBuf = Buffer.from(storedHashHex, "utf8");
  if (incomingBuf.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(incomingBuf, storedBuf);
}
