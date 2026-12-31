import { NextRequest, NextResponse } from "next/server";
import { EnquiryStatus, Gender, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { getClientIp } from "@/lib/rate-limit";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";
import { EDGE_PUBLIC_CACHE_CONTROL, jsonWithEtag } from "@/lib/http-cache";

const enquirySchema = z.object({
  schoolSlug: z.string().optional(),
  applyingForClassId: z.string().min(1),
  studentName: z.string().min(2),
  dob: z.string(),
  gender: z.nativeEnum(Gender),
  parentName: z.string().min(2),
  parentPhone: z.string().min(8),
  parentEmail: z.string().email().optional().or(z.literal("")),
  previousSchool: z.string().optional(),
  address: z.string().optional(),
});

export async function GET(req: NextRequest) {
  try {
    // Public metadata fetch for enquiry form dropdowns when ?public=1
    if (req.nextUrl.searchParams.get("public") === "1") {
      const slug =
        req.headers.get("x-tenant-slug") ??
        req.nextUrl.searchParams.get("slug") ??
        "sunrise";
      const school = await prisma.school.findUnique({
        where: { slug },
        select: {
          id: true,
          name: true,
          slug: true,
          logoUrl: true,
          primaryColor: true,
          tagline: true,
          admissionsOpen: true,
          city: true,
          board: true,
          classLevels: { orderBy: { displayOrder: "asc" }, select: { id: true, name: true } },
        },
      });
      return jsonWithEtag(req, { school }, { cacheControl: EDGE_PUBLIC_CACHE_CONTROL });
    }

    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 100,
      maxLimit: 500,
    });
    const where = { schoolId };
    const [total, enquiries] = await Promise.all([
      prisma.admissionEnquiry.count({ where }),
      prisma.admissionEnquiry.findMany({
        where,
        include: { applyingForClass: true, academicYear: true },
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
    ]);
    return NextResponse.json({
      enquiries,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const turnstile = await verifyTurnstileToken({
      token: body?.turnstileToken,
      expectedAction: "admission_enquiry",
      clientIp: getClientIp(req.headers),
    });
    if (!turnstile.ok) {
      return NextResponse.json(
        { error: turnstile.error ?? "Human verification failed." },
        { status: 403 }
      );
    }

    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
    }

    const d = parsed.data;
    const slug = req.headers.get("x-tenant-slug") ?? d.schoolSlug ?? "sunrise";
    const school = await prisma.school.findUnique({ where: { slug } });
    if (!school) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }
    if (!school.admissionsOpen) {
      return NextResponse.json(
        { error: "Online admissions are currently closed for this institution." },
        { status: 403 }
      );
    }

    const currentYear = await prisma.academicYear.findFirst({
      where: { schoolId: school.id, isCurrent: true },
    });
    if (!currentYear) {
      return NextResponse.json({ error: "No active academic year configured" }, { status: 400 });
    }

    const enquiry = await prisma.admissionEnquiry.create({
      data: {
        schoolId: school.id,
        academicYearId: currentYear.id,
        applyingForClassId: d.applyingForClassId,
        studentName: d.studentName,
        dob: new Date(d.dob),
        gender: d.gender,
        parentName: d.parentName,
        parentPhone: d.parentPhone,
        parentEmail: d.parentEmail || null,
        previousSchool: d.previousSchool,
        address: d.address,
      },
    });

    return NextResponse.json({ enquiry }, { status: 201 });
  } catch (err) {
    console.error("Enquiry POST error:", err);
    return NextResponse.json({ error: "Failed to submit enquiry" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { id, status, notes } = await req.json();

    const updated = await prisma.admissionEnquiry.updateMany({
      where: { id, schoolId },
      data: {
        status: status as EnquiryStatus,
        notes,
        reviewedById: session.userId,
      },
    });

    return NextResponse.json({ updated });
  } catch {
    return NextResponse.json({ error: "Failed to update enquiry" }, { status: 400 });
  }
}
