/**
 * Industry-standard Argon2id password hashing (pure WebAssembly via hash-wasm,
 * compatible with both Node.js AWS Lightsail and edge runtimes).
 * Seamlessly verifies legacy pbkdf2_sha256$ and bcrypt ($2a$/$2b$) hashes
 * so existing accounts continue working without forced resets.
 */
import { argon2Verify, argon2id } from "hash-wasm";

const LEGACY_PBKDF2_ITERATIONS = 100_000;
const LEGACY_KEY_LENGTH_BITS = 256;

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function fromHex(hex: string): Uint8Array {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  // OWASP Argon2id baseline: 19 MiB memory, 2 iterations, parallelism 1
  return argon2id({
    password,
    salt,
    parallelism: 1,
    iterations: 2,
    memorySize: 19_456,
    hashLength: 32,
    outputType: "encoded",
  });
}

export function needsPasswordRehash(storedHash: string): boolean {
  return !storedHash.startsWith("$argon2id$");
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;

  if (storedHash.startsWith("$argon2")) {
    try {
      return await argon2Verify({ password, hash: storedHash });
    } catch {
      return false;
    }
  }

  if (storedHash.startsWith("pbkdf2_sha256$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3) return false;
    const salt = fromHex(parts[1]);
    const expectedHex = parts[2];

    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveBits"]
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: salt.buffer as ArrayBuffer,
        iterations: LEGACY_PBKDF2_ITERATIONS,
        hash: "SHA-256",
      },
      key,
      LEGACY_KEY_LENGTH_BITS
    );
    const actualHex = toHex(new Uint8Array(derived));
    if (actualHex.length !== expectedHex.length) return false;
    let diff = 0;
    for (let i = 0; i < actualHex.length; i++) {
      diff |= actualHex.charCodeAt(i) ^ expectedHex.charCodeAt(i);
    }
    return diff === 0;
  }

  // Legacy bcrypt fallback ($2a$ / $2b$)
  const bcrypt = await import("bcryptjs");
  return bcrypt.compare(password, storedHash);
}
