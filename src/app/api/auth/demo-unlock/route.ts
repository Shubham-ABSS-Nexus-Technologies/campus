import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { signShortLivedToken } from "@/lib/auth";
import { getRequestHost, getRequestProto } from "@/lib/host";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { timingSafeEqualStrings } from "@/lib/otp";

const DEMO_UNLOCK_COOKIE_NAME = "cc_demo_unlocked";

const formUnlockSchema = z.object({
  autoLink: z.literal(false).optional(),
  fullName: z.string().trim().min(2, "Please enter your full name.").max(100),
  schoolName: z.string().trim().min(2, "Please enter your school or college name.").max(150),
  phone: z
    .string()
    .trim()
    .max(20, "Please enter a valid 10-digit phone number.")
    .transform((v) => v.replace(/[\s\-+]/g, "").replace(/^91(?=\d{10}$)/, ""))
    .refine((v) => /^\d{10}$/.test(v), "Please enter a valid 10-digit phone number."),
  code: z.string().trim().max(64).optional().default(""),
  turnstileToken: z.string().optional(),
});

const autoLinkSchema = z.object({
  autoLink: z.literal(true),
  code: z.string().trim().min(1, "Access code is required."),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`demo-unlock:${ip}`, 15, 60_000)).allowed) {
      return NextResponse.json(
        { error: "Too many unlock attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => ({}));
    const configuredCode = process.env.DEMO_ACCESS_CODE?.trim() ?? "";

    let unlockedSchool = "Shared Link Visitor";

    if (rawBody?.autoLink === true) {
      const parsedLink = autoLinkSchema.safeParse(rawBody);
      if (!parsedLink.success) {
        return NextResponse.json({ error: "Invalid unlock link." }, { status: 400 });
      }
      if (!configuredCode || !timingSafeEqualStrings(parsedLink.data.code, configuredCode)) {
        return NextResponse.json(
          { error: "Invalid or expired demo access code in link." },
          { status: 403 }
        );
      }
    } else {
      const turnstile = await verifyTurnstileToken({
        token: rawBody?.turnstileToken,
        expectedAction: "demo-unlock",
        clientIp: ip,
      });
      if (!turnstile.ok) {
        return NextResponse.json(
          { error: turnstile.error ?? "Human verification failed." },
          { status: 403 }
        );
      }

      const parsed = formUnlockSchema.safeParse(rawBody);
      if (!parsed.success) {
        const firstIssue = parsed.error.issues[0]?.message ?? "Please complete all required fields.";
        return NextResponse.json({ error: firstIssue }, { status: 400 });
      }

      const d = parsed.data;
      if (configuredCode && !timingSafeEqualStrings(d.code, configuredCode)) {
        return NextResponse.json(
          { error: "Invalid access code. Please contact CampusCore for a valid code." },
          { status: 403 }
        );
      }

      unlockedSchool = d.schoolName;

      await prisma.sandboxUnlock.create({
        data: {
          fullName: d.fullName,
          schoolName: d.schoolName,
          phone: d.phone,
          accessCode: d.code || null,
          ipAddress: ip,
        },
      });
    }

    const unlockToken = await signShortLivedToken(
      {
        unlocked: true,
        purpose: "demo_sandbox",
        schoolName: unlockedSchool,
      },
      "24h"
    );

    const host = getRequestHost(req.headers);
    const isHttps =
      process.env.NODE_ENV === "production" || getRequestProto(req.headers, host) === "https";

    const res = NextResponse.json({ ok: true, unlocked: true });
    res.cookies.set(DEMO_UNLOCK_COOKIE_NAME, unlockToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: isHttps,
      path: "/",
      maxAge: 60 * 60 * 24, // 24 hours
    });

    return res;
  } catch (err) {
    console.error("demo-unlock POST error:", err);
    return NextResponse.json(
      { error: "Unable to unlock sandbox right now. Please try again." },
      { status: 500 }
    );
  }
}
