import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPrismaMock } from "./helpers/prisma-mock";
import {
  LOCKOUT_DURATION_MS,
  assertNotLocked,
  recordFailedLogin,
  type LockoutDbClient,
} from "@/lib/account-lockout";

describe("Account lockout helpers (src/lib/account-lockout.ts)", () => {
  let db: ReturnType<typeof createPrismaMock>;

  beforeEach(() => {
    db = createPrismaMock();
    db.user.update.mockResolvedValue({});
    db.loginActivity.create.mockResolvedValue({});
  });

  it("does not lock on 4 wrong passwords, then locks for 15 minutes on the 5th attempt", async () => {
    const now = new Date("2027-01-01T10:00:00Z");
    const userState = {
      id: "user_1",
      schoolId: "sch_1",
      failedLoginAttempts: 0,
      lockedUntil: null as Date | null,
    };

    const lockoutDb: LockoutDbClient = {
      $transaction: (ops) => db.$transaction(ops),
      user: {
        update: async (args) => {
          const d = args.data;
          if (typeof d.failedLoginAttempts === "number") {
            userState.failedLoginAttempts = d.failedLoginAttempts;
          }
          if ("lockedUntil" in d) {
            userState.lockedUntil = (d.lockedUntil as Date | null) ?? null;
          }
          return db.user.update(args);
        },
      },
      loginActivity: {
        create: (args) => db.loginActivity.create(args),
      },
    };

    for (let attempt = 1; attempt <= 4; attempt++) {
      const res = await recordFailedLogin(
        userState,
        { ip: "10.0.0.1", userAgent: "MobileApp/1.0" },
        lockoutDb,
        now
      );
      expect(res.locked).toBe(false);
      expect(res.status).toBe(401);
      expect(userState.failedLoginAttempts).toBe(attempt);
      expect(userState.lockedUntil).toBeNull();
      expect(assertNotLocked(userState, now)).toEqual({ locked: false });
    }

    const fifth = await recordFailedLogin(
      userState,
      { ip: "10.0.0.1", userAgent: "MobileApp/1.0" },
      lockoutDb,
      now
    );

    expect(fifth.locked).toBe(true);
    expect(fifth.status).toBe(423);
    expect(userState.failedLoginAttempts).toBe(0);
    expect(userState.lockedUntil?.getTime()).toBe(now.getTime() + LOCKOUT_DURATION_MS);

    const checkWhileLocked = assertNotLocked(
      userState,
      new Date(now.getTime() + 60_000)
    );
    expect(checkWhileLocked.locked).toBe(true);
    if (checkWhileLocked.locked) {
      expect(checkWhileLocked.status).toBe(423);
      expect(checkWhileLocked.minsLeft).toBe(14);
    }

    expect(db.loginActivity.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: "LOCKED", userId: "user_1" }),
      })
    );
  });
});
