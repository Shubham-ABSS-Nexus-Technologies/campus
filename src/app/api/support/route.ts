import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sendSupportTicketEmail } from "@/lib/email";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";

const supportSchema = z.object({
  type: z.enum(["SUPPORT_TICKET", "CAREER_APPLICATION"]).default("SUPPORT_TICKET"),
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string().min(6),
  schoolOrRole: z.string().min(2),
  city: z.string().optional().default("India"),
  subject: z.string().min(3),
  message: z.string().min(5),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`support:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }
    const parsed = supportSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Please fill in all required fields accurately." },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const prefix = d.type === "CAREER_APPLICATION" ? "JOB" : "SUP";
    const ticketRef = `${prefix}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

    await prisma.demoLead.create({
      data: {
        schoolName:
          d.type === "CAREER_APPLICATION"
            ? `[CAREER_APPLICATION] ${d.schoolOrRole}`
            : `[SUPPORT] ${d.schoolOrRole}`,
        contactName: d.name.trim(),
        designation: d.type === "CAREER_APPLICATION" ? d.schoolOrRole : d.subject.slice(0, 80),
        phone: d.phone.trim(),
        email: d.email.toLowerCase().trim(),
        city: d.city.trim() || "India",
        board: BoardType.CBSE,
        studentCount: 0,
        status: LeadStatus.NEW,
        notes: `[${d.type}] Ref: ${ticketRef} | Subject: ${d.subject} | Details: ${d.message}`,
      },
    });

    await sendSupportTicketEmail({
      to: d.email.toLowerCase().trim(),
      name: d.name.trim(),
      ticketRef,
      subject: d.subject,
    });

    return NextResponse.json({ ok: true, ticketRef }, { status: 201 });
  } catch (err) {
    console.error("Support/Career submission error:", err);
    return NextResponse.json({ error: "Failed to submit request." }, { status: 500 });
  }
}
