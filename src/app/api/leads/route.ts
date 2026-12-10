import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendDemoLeadEmails, sendTenantWelcomeEmail } from "@/lib/mail";
import { isReservedSubdomain } from "@/lib/tenant";
import { verifyTurnstileToken } from "@/lib/turnstile";

const leadSchema = z.object({
  schoolName: z.string().min(3),
  contactName: z.string().min(2),
  designation: z.string().min(2),
  phone: z.string().min(8),
  email: z.string().email(),
  city: z.string().min(2),
  board: z.nativeEnum(BoardType).default(BoardType.CBSE),
  studentCount: z.coerce.number().int().min(10).default(500),
  notes: z.string().optional(),
});

export async function GET() {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const leads = await prisma.demoLead.findMany({
      orderBy: { createdAt: "desc" },
    });
    return NextResponse.json({ leads });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    const rl = checkRateLimit(`leads:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many requests. Try again later." }, { status: 429 });
    }

    const body = await req.json();
    const turnstile = await verifyTurnstileToken({
      token: body?.turnstileToken,
      expectedAction: "book_demo",
      clientIp: ip,
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error ?? "Human verification failed." },
        { status: 403 }
      );
    }

    const parsed = leadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }
    const lead = await prisma.demoLead.create({
      data: parsed.data,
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
      console.error("Non-blocking lead mail error:", mailErr);
    }

    return NextResponse.json({ lead }, { status: 201 });
  } catch (err) {
    console.error("Lead POST error:", err);
    return NextResponse.json({ error: "Failed to submit demo request" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();

    if (body.action === "CONVERT") {
      const lead = await prisma.demoLead.findUnique({ where: { id: body.id } });
      if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      if (lead.status === LeadStatus.CONVERTED) {
        return NextResponse.json({ error: "Lead already converted" }, { status: 400 });
      }

      const baseSlug = lead.schoolName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 20) || "school";
      let slug = `${baseSlug}-${Math.random().toString(36).substring(2, 5)}`;
      if (isReservedSubdomain(slug)) {
        slug = `school-${slug}`;
      }
      const passwordHash = await hashPassword("Password@123");

      const school = await prisma.$transaction(async (tx) => {
        const createdSchool = await tx.school.create({
          data: {
            name: lead.schoolName,
            slug,
            board: lead.board,
            email: lead.email,
            phone: lead.phone,
            city: lead.city,
            subscriptionPlan: "STARTER",
            studentCap: Math.max(lead.studentCount, 500),
          },
        });

        await tx.user.create({
          data: {
            schoolId: createdSchool.id,
            name: lead.contactName,
            email: lead.email.toLowerCase(),
            phone: lead.phone,
            passwordHash,
            role: Role.SCHOOL_ADMIN,
          },
        });

        await tx.academicYear.create({
          data: {
            schoolId: createdSchool.id,
            name: "2026-2027",
            startDate: new Date("2026-04-01"),
            endDate: new Date("2027-03-31"),
            isCurrent: true,
          },
        });

        const classNames = [
          { name: "Nursery", order: -2 },
          { name: "LKG", order: -1 },
          { name: "UKG", order: 0 },
          ...Array.from({ length: 12 }, (_, i) => ({ name: `Class ${i + 1}`, order: i + 1 })),
        ];
        await tx.classLevel.createMany({
          data: classNames.map((c) => ({
            schoolId: createdSchool.id,
            name: c.name,
            displayOrder: c.order,
          })),
        });

        await tx.demoLead.update({
          where: { id: lead.id },
          data: { status: LeadStatus.CONVERTED },
        });

        return createdSchool;
      });

      try {
        const domain = process.env.NEXT_PUBLIC_APP_DOMAIN ?? "campuscore.app";
        void sendTenantWelcomeEmail({
          adminEmail: lead.email,
          adminName: lead.contactName,
          schoolName: lead.schoolName,
          subdomainUrl: `https://${school.slug}.${domain}`,
        });
      } catch (mailErr) {
        console.error("Non-blocking welcome mail error:", mailErr);
      }

      return NextResponse.json({ school, converted: true });
    }

    const updated = await prisma.demoLead.update({
      where: { id: body.id },
      data: {
        ...(body.status ? { status: body.status as LeadStatus } : {}),
        ...(typeof body.notes === "string" ? { notes: body.notes } : {}),
      },
    });
    return NextResponse.json({ lead: updated });
  } catch (err) {
    console.error("Lead PATCH error:", err);
    return NextResponse.json({ error: "Failed to update lead (check duplicate email)" }, { status: 400 });
  }
}
