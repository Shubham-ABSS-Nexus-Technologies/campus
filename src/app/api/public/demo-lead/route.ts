import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendDemoLeadEmails } from "@/lib/email";

const demoLeadSchema = z.object({
  schoolName: z.string().trim().min(2, "Please enter your school name."),
  contactName: z.string().trim().min(2, "Please enter your full name."),
  designation: z.string().optional().default("Principal / Director"),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s\-+]/g, "").replace(/^91(?=\d{10}$)/, ""))
    .refine((v) => /^\d{6,15}$/.test(v), "Please enter a valid mobile number."),
  email: z.string().email("Please enter a valid official email.").optional().or(z.literal("")),
  city: z.string().trim().optional().default("India"),
  board: z.nativeEnum(BoardType).optional().default(BoardType.CBSE),
  studentCount: z.coerce.number().int().min(10).default(500),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!checkRateLimit(`public-lead:${ip}`, 10, 60_000).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }

    const parsed = demoLeadSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: "Please complete all required fields." }, { status: 400 });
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
        designation: d.designation.trim(),
        phone: d.phone,
        email: resolvedEmail,
        city: d.city || "India",
        board: d.board,
        studentCount: d.studentCount,
        status: LeadStatus.NEW,
      },
    });

    void sendDemoLeadEmails({
      schoolName: lead.schoolName,
      contactName: lead.contactName,
      email: lead.email,
      phone: lead.phone,
      city: lead.city,
      board: lead.board,
      studentCount: lead.studentCount,
    });

    return NextResponse.json({ ok: true, id: lead.id }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit demo request" }, { status: 500 });
  }
}
