import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendDemoLeadEmails } from "@/lib/mail";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { formatValidationError, readBoundedJsonBody } from "@/lib/validation";

const demoLeadSchema = z.object({
  schoolName: z.string().trim().min(2).max(200),
  contactName: z.string().trim().min(2).max(100),
  designation: z.string().trim().max(200).optional().default("Principal / Director"),
  phone: z
    .string()
    .trim()
    .max(20)
    .refine((v) => /^[0-9+\-\s().]+$/.test(v), "Invalid phone number")
    .transform((v) => v.replace(/\D/g, "").replace(/^91(?=\d{10}$)/, ""))
    .refine((v) => /^\d{8,15}$/.test(v), "Invalid phone number"),
  email: z.string().trim().max(254).email().optional().or(z.literal("")),
  city: z.string().trim().max(200).optional().default("India"),
  board: z.nativeEnum(BoardType).optional().default(BoardType.CBSE),
  studentCount: z.coerce.number().int().min(1).max(100_000).default(500),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`public-demo-lead:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }

    const bodyCheck = await readBoundedJsonBody(req);
    if (!bodyCheck.ok) return bodyCheck.response;
    const rawBody = bodyCheck.data;

    const turnstile = await verifyTurnstileToken({
      token: rawBody.turnstileToken,
      expectedAction: "demo-lead",
      clientIp: ip,
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error ?? "Human verification failed." },
        { status: 403 }
      );
    }

    const parsed = demoLeadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatValidationError(parsed.error) },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const resolvedEmail =
      d.email && d.email.trim().length > 0
        ? d.email.toLowerCase().trim()
        : `demo-${d.phone}@lead.campuscore.website`;

    const lead = await prisma.demoLead.create({
      data: {
        schoolName: d.schoolName,
        contactName: d.contactName,
        designation: d.designation || "Principal / Director",
        phone: d.phone,
        email: resolvedEmail,
        city: d.city || "India",
        board: d.board,
        studentCount: d.studentCount,
        status: LeadStatus.NEW,
        notes: "Submitted via Book Free Demo form.",
      },
    });

    try {
      void sendDemoLeadEmails({
        schoolName: lead.schoolName,
        contactName: lead.contactName,
        email: lead.email,
        phone: lead.phone,
        city: lead.city,
        board: lead.board,
        studentCount: lead.studentCount,
      });
    } catch (mailErr) {
      console.error(
        "Non-blocking public demo-lead mail error:",
        mailErr instanceof Error ? mailErr.message : "unknown_error"
      );
    }

    return NextResponse.json({ ok: true, id: lead.id }, { status: 201 });
  } catch (err) {
    console.error(
      "public demo-lead POST error:",
      err instanceof Error ? err.message : "unknown_error"
    );
    return NextResponse.json({ error: "Failed to submit demo request" }, { status: 500 });
  }
}
