import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendDemoLeadEmails } from "@/lib/mail";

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
  studentCount: z.coerce.number().int().min(1).default(500),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`public-lead:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }

    const parsed = demoLeadSchema.safeParse(await req.json());
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Please complete all required fields.";
      return NextResponse.json({ error: firstIssue }, { status: 400 });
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
        designation: d.designation.trim() || "Principal / Director",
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
      console.error("Non-blocking public demo-lead mail error:", mailErr);
    }

    return NextResponse.json({ ok: true, id: lead.id }, { status: 201 });
  } catch (err) {
    console.error("public demo-lead POST error:", err);
    return NextResponse.json({ error: "Failed to submit demo request" }, { status: 500 });
  }
}
