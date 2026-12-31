import { NextRequest, NextResponse } from "next/server";
import { EnquiryStatus, Gender } from "@prisma/client";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { classifyHost, getRequestHost } from "@/lib/host";
import { sendEmail } from "@/lib/email";

const publicAdmissionSchema = z.object({
  schoolSlug: z.string().optional(),
  studentName: z.string().min(2),
  parentName: z.string().min(2),
  parentPhone: z.string().min(8),
  parentEmail: z.string().email().optional().or(z.literal("")),
  applyingForClassId: z.string().optional(),
  previousSchool: z.string().optional(),
  notes: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`public-admissions:${ip}`, 10, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many requests. Please wait a minute." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = publicAdmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Please fill in all required fields." }, { status: 400 });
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
        studentName: d.studentName.trim(),
        dob: new Date("2012-01-01"),
        gender: Gender.OTHER,
        parentName: d.parentName.trim(),
        parentPhone: d.parentPhone.trim(),
        parentEmail: d.parentEmail?.trim() || null,
        previousSchool: d.previousSchool?.trim() || null,
        address: d.notes?.trim() || null,
        status: EnquiryStatus.NEW,
      },
    });

    if (d.parentEmail?.trim()) {
      void sendEmail({
        to: d.parentEmail.trim(),
        subject: `Admission Enquiry Received — ${school.name}`,
        html: `<p>Dear <strong>${d.parentName}</strong>,</p><p>Thank you for submitting an admission enquiry for <strong>${d.studentName}</strong> at <strong>${school.name}</strong>.</p><p>Reference ID: <strong>${enquiry.id}</strong>. Our admissions office will contact you shortly.</p>`,
      });
    }

    return NextResponse.json({ ok: true, enquiryId: enquiry.id }, { status: 201 });
  } catch (err) {
    console.error("Public admission error:", err);
    return NextResponse.json({ error: "Failed to submit admission enquiry." }, { status: 500 });
  }
}
