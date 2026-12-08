import { NextRequest, NextResponse } from "next/server";
import { Gender, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/password";

/**
 * Bulk CSV Student Import
 * Expected CSV header: firstName,lastName,email,dob,gender,bloodGroup
 */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { sectionId, csvText } = await req.json();

    if (!sectionId || !csvText) {
      return NextResponse.json({ error: "sectionId and csvText are required" }, { status: 400 });
    }

    const section = await prisma.section.findFirst({
      where: { id: sectionId, schoolId },
    });
    if (!section) {
      return NextResponse.json({ error: "Section not found" }, { status: 404 });
    }

    const lines = String(csvText)
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      return NextResponse.json({ error: "CSV must include header + at least 1 row" }, { status: 400 });
    }

    const passwordHash = await hashPassword("Demo@123");
    const dataRows = lines.slice(1);
    let importedCount = 0;
    const errors: string[] = [];

    const lastRollAgg = await prisma.studentProfile.aggregate({
      where: { schoolId, sectionId: section.id },
      _max: { rollNumber: true },
    });
    let nextRoll = (lastRollAgg._max.rollNumber ?? 0) + 1;
    let totalCount = await prisma.studentProfile.count({ where: { schoolId } });

    for (let i = 0; i < dataRows.length; i++) {
      const cols = dataRows[i].split(",").map((c) => c.trim());
      const [firstName, lastName, email, dob, genderRaw, bloodGroup] = cols;
      if (!firstName || !lastName || !email || !dob) {
        errors.push(`Row ${i + 2}: Missing required columns`);
        continue;
      }

      const gender: Gender =
        genderRaw?.toUpperCase() === "FEMALE"
          ? Gender.FEMALE
          : genderRaw?.toUpperCase() === "OTHER"
          ? Gender.OTHER
          : Gender.MALE;

      try {
        await prisma.$transaction(async (tx) => {
          const user = await tx.user.create({
            data: {
              schoolId,
              email: email.toLowerCase(),
              name: `${firstName} ${lastName}`,
              passwordHash,
              role: Role.STUDENT,
            },
          });

          totalCount += 1;
          const admNo = `ADM-${new Date().getFullYear()}-${String(totalCount).padStart(4, "0")}`;

          await tx.studentProfile.create({
            data: {
              schoolId,
              userId: user.id,
              academicYearId: section.academicYearId,
              sectionId: section.id,
              admissionNumber: admNo,
              rollNumber: nextRoll++,
              firstName,
              lastName,
              dob: new Date(dob),
              gender,
              bloodGroup: bloodGroup || null,
            },
          });
        });
        importedCount += 1;
      } catch {
        errors.push(`Row ${i + 2}: Duplicate email (${email}) or invalid date`);
      }
    }

    return NextResponse.json({ importedCount, errors });
  } catch (err) {
    console.error("CSV import error:", err);
    return NextResponse.json({ error: "Bulk import failed" }, { status: 500 });
  }
}
