import { NextRequest, NextResponse } from "next/server";
import { BoardType, LeadStatus, Role } from "@prisma/client";
import crypto from "crypto";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sendDemoLeadEmails, sendTenantWelcomeEmail } from "@/lib/mail";
import { buildSubdomainUrl, isReservedSubdomain } from "@/lib/tenant";
import { getRequestHost } from "@/lib/host";
import { provisionSchoolDefaults } from "@/lib/school-defaults";
import { recordAuditLog } from "@/lib/audit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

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

export async function GET(req: NextRequest) {
  try {
    await requireAuth([Role.SUPER_ADMIN]);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 100,
      maxLimit: 500,
    });
    const where = { NOT: { designation: "Live Sandbox Visitor" } };
    const [total, leads] = await Promise.all([
      prisma.demoLead.count({ where }),
      prisma.demoLead.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);
    return NextResponse.json({
      leads,
      pagination: buildPaginationMeta(page, limit, total),
    });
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
    const session = await requireAuth([Role.SUPER_ADMIN]);
    const body = await req.json();

    if (body.action === "CONVERT") {
      const lead = await prisma.demoLead.findUnique({ where: { id: body.id } });
      if (!lead) return NextResponse.json({ error: "Lead not found" }, { status: 404 });
      if (lead.status === LeadStatus.CONVERTED) {
        return NextResponse.json({ error: "Lead already converted" }, { status: 400 });
      }

      const rawEmail =
        typeof body.adminEmail === "string" && body.adminEmail.trim()
          ? body.adminEmail.trim().toLowerCase()
          : lead.email.trim().toLowerCase();

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return NextResponse.json({ error: "Please provide a valid Admin Email address." }, { status: 400 });
      }

      const rawSlugInput =
        typeof body.customSlug === "string" && body.customSlug.trim()
          ? body.customSlug.trim().toLowerCase()
          : `${lead.schoolName
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, "-")
              .replace(/^-|-$/g, "")
              .slice(0, 22) || "school"}-${Math.random().toString(36).substring(2, 5)}`;

      let slug = rawSlugInput.replace(/[^a-z0-9-]/g, "").replace(/^-|-$/g, "");
      if (slug.length < 2) {
        return NextResponse.json({ error: "Subdomain slug must be at least 2 characters." }, { status: 400 });
      }
      if (isReservedSubdomain(slug)) {
        slug = `school-${slug}`;
      }

      const [existingSlug, existingUser] = await Promise.all([
        prisma.school.findUnique({ where: { slug }, select: { id: true } }),
        prisma.user.findUnique({ where: { email: rawEmail }, select: { id: true } }),
      ]);
      if (existingSlug) {
        return NextResponse.json(
          { error: `Subdomain "${slug}" is already taken. Please pick another slug.` },
          { status: 409 }
        );
      }
      if (existingUser) {
        return NextResponse.json(
          { error: `User email "${rawEmail}" already exists. Provide a unique School Admin email.` },
          { status: 409 }
        );
      }

      const tempPassword = `Campus@${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const passwordHash = await hashPassword(tempPassword);
      const isCollege = body.institutionType === "COLLEGE";
      const portalUrl = buildSubdomainUrl(slug, "/login", getRequestHost(req.headers));

      const school = await prisma.$transaction(async (tx) => {
        const createdSchool = await tx.school.create({
          data: {
            name: lead.schoolName,
            slug,
            board: lead.board,
            email: rawEmail,
            phone: lead.phone,
            city: lead.city,
            institutionType: isCollege ? "COLLEGE" : "SCHOOL",
            subscriptionPlan: "STARTER",
            studentCap: Math.max(lead.studentCount, 500),
            hasHostel: isCollege,
            hasTransport: !isCollege,
            hasCourseRegistration: isCollege,
            hasPlacements: isCollege,
            hasOnlineExam: isCollege,
            hasClubs: true,
            hasLibrary: true,
          },
        });

        await tx.user.create({
          data: {
            schoolId: createdSchool.id,
            name: lead.contactName,
            email: rawEmail,
            phone: lead.phone,
            passwordHash,
            role: Role.SCHOOL_ADMIN,
          },
        });

        await tx.feeHead.createMany({
          data: [
            { schoolId: createdSchool.id, name: "Tuition Fee" },
            { schoolId: createdSchool.id, name: "Exam Fee" },
            { schoolId: createdSchool.id, name: "Transport Fee" },
          ],
        });

        await provisionSchoolDefaults(tx, createdSchool.id);

        const prevNotes = lead.notes ? `${lead.notes} | ` : "";
        await tx.demoLead.update({
          where: { id: lead.id },
          data: {
            status: LeadStatus.CONVERTED,
            email: rawEmail,
            notes: `${prevNotes}Portal: ${portalUrl} (Admin: ${rawEmail})`,
          },
        });

        return createdSchool;
      });

      await recordAuditLog({
        schoolId: school.id,
        userId: session.userId,
        action: "CREATE",
        entityType: "SCHOOL_CONVERTED_FROM_LEAD",
        entityId: school.id,
        newData: { slug: school.slug, adminEmail: rawEmail, leadId: lead.id },
      });

      let emailSent = false;
      if (!rawEmail.endsWith("@lead.campuscore.website")) {
        try {
          await sendTenantWelcomeEmail({
            adminEmail: rawEmail,
            adminName: lead.contactName,
            schoolName: lead.schoolName,
            subdomainUrl: portalUrl,
            tempPassword,
          });
          emailSent = Boolean(process.env.RESEND_API_KEY);
        } catch (mailErr) {
          console.error("Non-blocking welcome mail error:", mailErr);
        }
      }

      return NextResponse.json({
        school,
        converted: true,
        emailSent,
        credentials: {
          schoolName: school.name,
          slug: school.slug,
          portalUrl,
          email: rawEmail,
          tempPassword,
          phone: lead.phone,
          contactName: lead.contactName,
        },
      });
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
    return NextResponse.json({ error: "Failed to update lead." }, { status: 400 });
  }
}
