import { describe, expect, it } from "vitest";
import {
  TEMP_PASSWORD_ALPHABET,
  TEMP_PASSWORD_LENGTH,
  generateTempPassword,
} from "@/lib/temp-password";

describe("generateTempPassword (src/lib/temp-password.ts)", () => {
  it("generates a 12-character password containing upper, lower, and digit from the unambiguous alphabet", () => {
    for (let i = 0; i < 10; i++) {
      const pw = generateTempPassword();
      expect(pw).toHaveLength(TEMP_PASSWORD_LENGTH);
      expect(pw).toHaveLength(12);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[0-9]/);
      expect(pw).not.toMatch(/[0O1lI]/);

      for (const ch of pw) {
        expect(TEMP_PASSWORD_ALPHABET.includes(ch)).toBe(true);
      }
    }

    expect(generateTempPassword()).not.toBe(generateTempPassword());
  });
});
