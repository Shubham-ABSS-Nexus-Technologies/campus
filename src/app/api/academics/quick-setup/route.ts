import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { provisionSchoolDefaults } from "@/lib/school-defaults";
import { formatValidationError, shortTextSchema } from "@/lib/validation";

const quickSetupSchema = z.object({
  classes: z.array(shortTextSchema).max(500).optional(),
  sections: z.array(shortTextSchema).max(500).optional(),
  subjects: z.array(shortTextSchema).max(500).optional(),
  terms: z.array(shortTextSchema).max(500).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);

    const rawBody = await req.text();
    if (rawBody.trim().length > 0) {
      let jsonBody: unknown;
      try {
        jsonBody = JSON.parse(rawBody);
      } catch {
        return NextResponse.json({ error: "Invalid request." }, { status: 400 });
      }
      const parsed = quickSetupSchema.safeParse(jsonBody);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatValidationError(parsed.error) },
          { status: 400 }
        );
      }
    }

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
