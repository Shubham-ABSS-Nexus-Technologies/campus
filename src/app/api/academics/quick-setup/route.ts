import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { provisionSchoolDefaults } from "@/lib/school-defaults";

export async function POST() {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);

    const summary = await prisma.$transaction(async (tx) => {
      await provisionSchoolDefaults(tx, schoolId);
      const [sectionsCount, subjectsCount, termsCount] = await Promise.all([
        tx.section.count({ where: { schoolId } }),
        tx.subject.count({ where: { schoolId } }),
        tx.examTerm.count({ where: { schoolId } }),
      ]);
      return { sectionsCount, subjectsCount, termsCount };
    });

    return NextResponse.json({
      ok: true,
      message: `Auto-setup complete: ${summary.sectionsCount} sections, ${summary.subjectsCount} subjects, and ${summary.termsCount} exam terms ready.`,
      ...summary,
    });
  } catch (err) {
    console.error("Quick setup error:", err);
    return NextResponse.json(
      { error: "Failed to run quick auto-setup." },
      { status: 500 }
    );
  }
}
