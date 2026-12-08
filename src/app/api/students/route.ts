import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { decryptField, maskAadhaar } from "@/lib/crypto";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const sectionId = req.nextUrl.searchParams.get("sectionId");
    const q = req.nextUrl.searchParams.get("q")?.trim();

    const students = await prisma.studentProfile.findMany({
      where: {
        schoolId,
        ...(sectionId ? { sectionId } : {}),
        ...(q
          ? {
              OR: [
                { firstName: { contains: q, mode: "insensitive" } },
                { lastName: { contains: q, mode: "insensitive" } },
                { admissionNumber: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      include: {
        section: { include: { classLevel: true } },
        user: { select: { email: true } },
      },
      orderBy: [{ section: { classLevel: { displayOrder: "asc" } } }, { rollNumber: "asc" }],
    });

    const sanitized = students.map((s) => ({
      ...s,
      aadhaarEncrypted: undefined,
      maskedAadhaar: maskAadhaar(decryptField(s.aadhaarEncrypted)),
    }));

    return NextResponse.json({ students: sanitized });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
