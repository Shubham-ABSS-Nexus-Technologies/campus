import { NextRequest, NextResponse } from "next/server";
import { randomAlphaNumUpper } from "@/lib/random";
import { BoardType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendSupportTicketEmail } from "@/lib/email";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import {
  formatValidationError,
  phoneInputSchema,
  readBoundedJsonBody,
} from "@/lib/validation";

const supportSchema = z.object({
  type: z.enum(["SUPPORT_TICKET", "CAREER_APPLICATION"]).default("SUPPORT_TICKET"),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  phone: phoneInputSchema,
  schoolOrRole: z.string().trim().min(2).max(200),
  city: z.string().trim().max(200).optional().default("India"),
  subject: z.string().trim().min(3).max(200),
  message: z.string().trim().min(5).max(2000),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`public-support:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }

    const bodyCheck = await readBoundedJsonBody(req);
    if (!bodyCheck.ok) return bodyCheck.response;
    const rawBody = bodyCheck.data;

    const turnstile = await verifyTurnstileToken({
      token: rawBody.turnstileToken,
      expectedAction: "support",
      clientIp: ip,
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error ?? "Human verification failed." },
        { status: 403 }
      );
    }

    const parsed = supportSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatValidationError(parsed.error) },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const prefix = d.type === "CAREER_APPLICATION" ? "JOB" : "SUP";
    const ticketRef = `${prefix}-${randomAlphaNumUpper(6)}`;

    await prisma.demoLead.create({
      data: {
        schoolName:
          d.type === "CAREER_APPLICATION"
            ? `[CAREER_APPLICATION] ${d.schoolOrRole}`
            : `[SUPPORT] ${d.schoolOrRole}`,
        contactName: d.name,
        designation: d.type === "CAREER_APPLICATION" ? d.schoolOrRole : d.subject.slice(0, 80),
        phone: d.phone,
        email: d.email.toLowerCase(),
        city: d.city || "India",
        board: BoardType.CBSE,
        studentCount: 0,
        status: LeadStatus.NEW,
        notes: `[${d.type}] Ref: ${ticketRef} | Subject: ${d.subject} | Details: ${d.message}`,
      },
    });

    await sendSupportTicketEmail({
      to: d.email.toLowerCase(),
      name: d.name,
      ticketRef,
      subject: d.subject,
    });

    return NextResponse.json({ ok: true, ticketRef }, { status: 201 });
  } catch (err) {
    console.error(
      "Support/Career submission error:",
      err instanceof Error ? err.message : "unknown_error"
    );
    return NextResponse.json({ error: "Failed to submit request." }, { status: 500 });
  }
}
