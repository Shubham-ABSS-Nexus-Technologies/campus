import { NextRequest, NextResponse } from "next/server";
import { EnquiryStatus, Gender } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { classifyHost, getRequestHost } from "@/lib/host";
import { sendEmail } from "@/lib/email";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { escapeHtml } from "@/lib/security";
import {
  cuidOrIdSchema,
  formatValidationError,
  phoneInputSchema,
  readBoundedJsonBody,
} from "@/lib/validation";

const publicAdmissionSchema = z.object({
  schoolSlug: z.string().trim().max(200).optional(),
  studentName: z.string().trim().min(2).max(100),
  parentName: z.string().trim().min(2).max(100),
  parentPhone: phoneInputSchema,
  parentEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  applyingForClassId: cuidOrIdSchema.optional().or(z.literal("")),
  previousSchool: z.string().trim().max(200).optional(),
  notes: z.string().trim().max(2000).optional(),
  turnstileToken: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`public-admissions:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }

    const bodyCheck = await readBoundedJsonBody(req);
    if (!bodyCheck.ok) return bodyCheck.response;
    const rawBody = bodyCheck.data;

    const turnstile = await verifyTurnstileToken({
      token: rawBody.turnstileToken,
      expectedAction: "admissions",
      clientIp: ip,
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error ?? "Human verification failed." },
        { status: 403 }
      );
    }

    const parsed = publicAdmissionSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatValidationError(parsed.error) },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const classified = classifyHost(getRequestHost(req.headers));
    const slug = (d.schoolSlug || req.headers.get("x-tenant-slug") || classified.tenantSlug || "").toLowerCase().trim();

    if (!slug) {
      return NextResponse.json({ error: "School subdomain is required." }, { status: 400 });
    }

    const school = await prisma.school.findUnique({
      where: { slug },
      include: {
        academicYears: { where: { isCurrent: true }, take: 1 },
        classLevels: { orderBy: { displayOrder: "asc" }, take: 1 },
      },
    });

    if (!school || !school.isActive) {
      return NextResponse.json({ error: "School portal not found." }, { status: 404 });
    }

    const academicYearId = school.academicYears[0]?.id;
    const classLevelId = d.applyingForClassId || school.classLevels[0]?.id;

    if (!academicYearId || !classLevelId) {
      return NextResponse.json(
        { error: "School academic setup is incomplete. Contact school admin." },
        { status: 400 }
      );
    }

    const enquiry = await prisma.admissionEnquiry.create({
      data: {
        schoolId: school.id,
        academicYearId,
        applyingForClassId: classLevelId,
        studentName: d.studentName,
        dob: new Date("2012-01-01"),
        gender: Gender.OTHER,
        parentName: d.parentName,
        parentPhone: d.parentPhone,
        parentEmail: d.parentEmail || null,
        previousSchool: d.previousSchool || null,
        address: d.notes || null,
        status: EnquiryStatus.NEW,
      },
    });

    if (d.parentEmail) {
      void sendEmail({
        to: d.parentEmail,
        subject: `Admission Enquiry Received — ${school.name}`,
        html: `<p>Dear <strong>${escapeHtml(d.parentName)}</strong>,</p><p>Thank you for submitting an admission enquiry for <strong>${escapeHtml(d.studentName)}</strong> at <strong>${escapeHtml(school.name)}</strong>.</p><p>Reference ID: <strong>${escapeHtml(enquiry.id)}</strong>. Our admissions office will contact you shortly.</p>`,
      });
    }

    return NextResponse.json({ ok: true, enquiryId: enquiry.id }, { status: 201 });
  } catch (err) {
    console.error(
      "Public admission error:",
      err instanceof Error ? err.message : "unknown_error"
    );
    return NextResponse.json({ error: "Failed to submit admission enquiry." }, { status: 500 });
  }
}
