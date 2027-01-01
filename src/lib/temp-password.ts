import { randomInt } from "node:crypto";

const TEMP_UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const TEMP_LOWER = "abcdefghijkmnopqrstuvwxyz";
const TEMP_DIGITS = "23456789";

export const TEMP_PASSWORD_ALPHABET = `${TEMP_UPPER}${TEMP_LOWER}${TEMP_DIGITS}`;
export const TEMP_PASSWORD_LENGTH = 12;

/**
 * Generates a cryptographically random 12-character temporary password
 * from an unambiguous alphabet (excludes 0, O, 1, l, I) containing at least
 * one uppercase letter, one lowercase letter, and one digit.
 */
export function generateTempPassword(length = TEMP_PASSWORD_LENGTH): string {
  const targetLen = Math.max(length, 3);
  const chars: string[] = [
    TEMP_UPPER[randomInt(0, TEMP_UPPER.length)],
    TEMP_LOWER[randomInt(0, TEMP_LOWER.length)],
    TEMP_DIGITS[randomInt(0, TEMP_DIGITS.length)],
  ];
  for (let i = chars.length; i < targetLen; i++) {
    chars.push(TEMP_PASSWORD_ALPHABET[randomInt(0, TEMP_PASSWORD_ALPHABET.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}
