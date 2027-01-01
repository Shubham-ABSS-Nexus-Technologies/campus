import { randomBytes, randomInt } from "node:crypto";

const DIGITS_ALPHABET = "0123456789";
const UNAMBIGUOUS_UPPER_ALPHANUM = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Cryptographically random decimal digit string of the requested length.
 */
export function randomDigits(length: number): string {
  if (length <= 0) return "";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += DIGITS_ALPHABET[randomInt(0, DIGITS_ALPHABET.length)];
  }
  return out;
}

/**
 * Cryptographically random unambiguous uppercase alphanumeric string
 * (excludes 0, O, 1, I, L).
 */
export function randomAlphaNumUpper(length: number): string {
  if (length <= 0) return "";
  let out = "";
  for (let i = 0; i < length; i++) {
    out += UNAMBIGUOUS_UPPER_ALPHANUM[randomInt(0, UNAMBIGUOUS_UPPER_ALPHANUM.length)];
  }
  return out;
}

/**
 * Cryptographically random lowercase hex string encoded from `bytes` bytes.
 */
export function randomHex(bytes: number): string {
  if (bytes <= 0) return "";
  return randomBytes(bytes).toString("hex");
}
