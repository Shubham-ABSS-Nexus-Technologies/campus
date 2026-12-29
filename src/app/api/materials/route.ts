import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { isSafeHttpOrUploadUrl } from "@/lib/security";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const { classLevelId, subjectId, title, description, fileUrl, materialType } = await req.json();

    if (!classLevelId || !title || !fileUrl) {
      return NextResponse.json({ error: "classLevelId, title, and fileUrl are required." }, { status: 400 });
    }
    if (!isSafeHttpOrUploadUrl(String(fileUrl))) {
      return NextResponse.json({ error: "Invalid fileUrl protocol. Only https:// or uploaded files are allowed." }, { status: 400 });
    }

    const material = await prisma.studyMaterial.create({
      data: {
        schoolId,
        classLevelId: String(classLevelId),
        subjectId: subjectId ? String(subjectId) : null,
        title: String(title).trim(),
        description: description ? String(description).trim() : null,
        fileUrl: String(fileUrl).trim(),
        materialType: String(materialType || "NOTES"),
        uploadedById: session.userId,
      },
    });

    return NextResponse.json({ material }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to upload study material" }, { status: 400 });
  }
}
