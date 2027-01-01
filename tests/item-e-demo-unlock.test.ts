import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { rlMock } = vi.hoisted(() => ({
  rlMock: vi.fn(),
}));

vi.mock("@/lib/rate-limit", async () => {
  const actual = await vi.importActual<typeof import("@/lib/rate-limit")>("@/lib/rate-limit");
  return {
    ...actual,
    checkDistributedRateLimit: rlMock,
  };
});

import { POST } from "@/app/api/auth/demo-unlock/route";

describe("Item E: POST /api/auth/demo-unlock timingSafeEqual & distributed rate limit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.DEMO_ACCESS_CODE = "SUNRISE2026";
    rlMock.mockResolvedValue({ allowed: true, remaining: 14 });
  });

  function makeReq(code: string) {
    return new NextRequest("https://demo.campuscore.website/api/auth/demo-unlock", {
      method: "POST",
      headers: { "content-type": "application/json", host: "demo.campuscore.website" },
      body: JSON.stringify({ autoLink: true, code }),
    });
  }

  it("rejects different-length and wrong same-length codes with 403, and allows exact match", async () => {
    const shortRes = await POST(makeReq("SHORT"));
    expect(shortRes.status).toBe(403);

    const wrongEqualRes = await POST(makeReq("SUNRISE9999"));
    expect(wrongEqualRes.status).toBe(403);

    const okRes = await POST(makeReq("SUNRISE2026"));
    expect(okRes.status).toBe(200);
    expect(rlMock).toHaveBeenCalledWith(expect.stringMatching(/^demo-unlock:/), 15, 60_000);
  });

  it("returns 429 when distributed rate limit is exceeded", async () => {
    rlMock.mockResolvedValue({ allowed: false, remaining: 0 });
    const res = await POST(makeReq("SUNRISE2026"));
    expect(res.status).toBe(429);
  });
});
