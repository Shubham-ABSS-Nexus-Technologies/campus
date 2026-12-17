import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendDemoLeadEmails } from "@/lib/email";

const demoLeadSchema = z.object({
  schoolName: z.string().min(2),
  contactName: z.string().min(2),
  designation: z.string().optional().default("Principal / Director"),
  phone: z.string().min(6),
  email: z.string().email(),
  city: z.string().optional().default("India"),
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
    const lead = await prisma.demoLead.create({
      data: {
        schoolName: d.schoolName.trim(),
        contactName: d.contactName.trim(),
        designation: d.designation.trim(),
        phone: d.phone.trim(),
        email: d.email.toLowerCase().trim(),
        city: d.city.trim(),
        board: BoardType.CBSE,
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
