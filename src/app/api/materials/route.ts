import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { isSafeHttpOrUploadUrl } from "@/lib/security";
import {
  cuidOrIdSchema,
  parseValidatedJson,
  shortTextSchema,
} from "@/lib/validation";

const materialCreateSchema = z.object({
  classLevelId: cuidOrIdSchema,
  subjectId: cuidOrIdSchema.optional().nullable().or(z.literal("")),
  title: shortTextSchema,
  description: z.string().trim().max(5000).optional().nullable(),
  fileUrl: z.string().trim().min(1).max(1000),
  materialType: z.string().trim().max(60).optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const parsed = await parseValidatedJson(req, materialCreateSchema);
    if (!parsed.ok) return parsed.response;
    const { classLevelId, subjectId, title, description, fileUrl, materialType } = parsed.data;

    if (!isSafeHttpOrUploadUrl(fileUrl)) {
      return NextResponse.json({ error: "Invalid fileUrl protocol. Only https:// or uploaded files are allowed." }, { status: 400 });
    }

    const material = await prisma.studyMaterial.create({
      data: {
        schoolId,
        classLevelId,
        subjectId: subjectId || null,
        title,
        description: description || null,
        fileUrl,
        materialType: materialType || "NOTES",
        uploadedById: session.userId,
      },
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to upload study material" }, { status: 400 });
  }
}
