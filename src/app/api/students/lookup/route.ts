import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN, Role.TEACHER, Role.ACCOUNTANT]);
    const schoolId = assertTenantId(session.schoolId);
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();

    if (q.length < 1) {
      return NextResponse.json({ students: [] });
    }

    const numericRoll = /^\d+$/.test(q) ? Number(q) : null;

    const students = await prisma.studentProfile.findMany({
      where: {
        schoolId,
        OR: [
          { admissionNumber: { contains: q, mode: "insensitive" } },
          { firstName: { contains: q, mode: "insensitive" } },
          { lastName: { contains: q, mode: "insensitive" } },
          ...(numericRoll !== null ? [{ rollNumber: numericRoll }] : []),
          { user: { email: { contains: q, mode: "insensitive" } } },
          { user: { phone: { contains: q, mode: "insensitive" } } },
          {
            parents: {
              some: {
                parent: {
                  user: { phone: { contains: q, mode: "insensitive" } },
                },
              },
            },
          },
        ],
      },
      include: {
        section: { include: { classLevel: true } },
        user: { select: { email: true, phone: true } },
      },
      take: 10,
      orderBy: [{ firstName: "asc" }, { rollNumber: "asc" }],
    });

    return NextResponse.json({
      students: students.map((s) => ({
        id: s.id,
        name: `${s.firstName} ${s.lastName}`,
        admissionNumber: s.admissionNumber,
        rollNumber: s.rollNumber,
        classLabel: `${s.section.classLevel.name} - ${s.section.name}`,
        photoUrl: s.photoUrl,
        status: s.status,
      })),
    });
  } catch {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
}
