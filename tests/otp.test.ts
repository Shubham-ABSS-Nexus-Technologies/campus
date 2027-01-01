import { describe, expect, it } from "vitest";
import {
  OTP_MAX_ATTEMPTS,
  generateOtp,
  hashOtp,
  verifyPurposeScopedOtp,
} from "@/lib/otp";

describe("OTP helpers (src/lib/otp.ts)", () => {
  it("generateOtp returns a 6-digit string and varies across calls", () => {
    const a = generateOtp();
    const b = generateOtp();
    const c = generateOtp();

    expect(a).toMatch(/^\d{6}$/);
    expect(b).toMatch(/^\d{6}$/);
    expect(c).toMatch(/^\d{6}$/);
    expect(new Set([a, b, c]).size).toBeGreaterThan(1);
  });

  it("flags wrong attempts to increment and clears/invalidates OTP on the 5th wrong attempt", async () => {
    const secretOtp = generateOtp();
    const wrongOtp = secretOtp === "123456" ? "654321" : "123456";
    const record: { otpHash: string | null; expiresAt: Date | null; attempts: number } = {
      otpHash: await hashOtp(secretOtp),
      expiresAt: new Date(Date.now() + 15 * 60_000),
      attempts: 0,
    };

    for (let attempt = 1; attempt <= OTP_MAX_ATTEMPTS; attempt++) {
      const res = await verifyPurposeScopedOtp({ candidateOtp: wrongOtp, record });
      expect(res.ok).toBe(false);
      if (!res.ok) {
        expect(res.shouldIncrement).toBe(true);
        record.attempts += 1;
        if (attempt < OTP_MAX_ATTEMPTS) {
          expect(res.shouldInvalidate).toBe(false);
        } else {
          expect(res.shouldInvalidate).toBe(true);
          record.otpHash = null;
          record.expiresAt = null;
          record.attempts = 0;
        }
      }
    }

    // Even supplying the original secret OTP fails after 5th-attempt invalidation
    const postLock = await verifyPurposeScopedOtp({ candidateOtp: secretOtp, record });
    expect(postLock.ok).toBe(false);
  });
});
