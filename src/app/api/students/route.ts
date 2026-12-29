import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField, maskAadhaar } from "@/lib/crypto";
import { buildPaginationMeta, parsePaginationParams } from "@/lib/pagination";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const sectionId = req.nextUrl.searchParams.get("sectionId");
    const q = req.nextUrl.searchParams.get("q")?.trim();
    const { page, limit, skip } = parsePaginationParams(req.nextUrl.searchParams, {
      defaultLimit: 50,
      maxLimit: 500,
    });

    const where = {
      schoolId,
      ...(sectionId ? { sectionId } : {}),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: "insensitive" as const } },
              { lastName: { contains: q, mode: "insensitive" as const } },
              { admissionNumber: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    };

    const [total, students] = await Promise.all([
      prisma.studentProfile.count({ where }),
      prisma.studentProfile.findMany({
        where,
        include: {
          section: { include: { classLevel: true } },
          user: { select: { email: true } },
        },
        orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { rollNumber: "asc" }],
        skip,
        take: limit,
      }),
    ]);

    const sanitized = students.map((s) => ({
      ...s,
      aadhaarEncrypted: undefined,
      maskedAadhaar: maskAadhaar(decryptField(s.aadhaarEncrypted)),
    }));

    return NextResponse.json({
      students: sanitized,
      pagination: buildPaginationMeta(page, limit, total),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
