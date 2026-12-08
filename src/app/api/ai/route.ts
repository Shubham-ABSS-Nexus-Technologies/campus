import { NextRequest, NextResponse } from "next/server";
import { AiFeature, Prisma, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertTenantId, prisma } from "@/lib/prisma";
import { generateQuestionPaper, generateStudentRemarks } from "@/lib/ai/provider";

export async function POST(req: NextRequest) {
  try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const body = await req.json();

    if (body.feature === "QUESTION_PAPER") {
      const result = await generateQuestionPaper(body.payload);
      await prisma.aiGenerationLog.create({
        data: {
          schoolId,
          userId: session.userId,
          feature: AiFeature.QUESTION_PAPER,
          promptPayload: body.payload as Prisma.InputJsonValue,
          responsePayload: result as unknown as Prisma.InputJsonValue,
          provider: result.provider,
        },
      });
      return NextResponse.json({ result });
    }

    if (body.feature === "STUDENT_REMARKS") {
      const result = await generateStudentRemarks(body.payload);
      await prisma.aiGenerationLog.create({
        data: {
          schoolId,
          userId: session.userId,
          feature: AiFeature.STUDENT_REMARKS,
          promptPayload: body.payload as Prisma.InputJsonValue,
          responsePayload: result as unknown as Prisma.InputJsonValue,
          provider: result.provider,
        },
      });
      return NextResponse.json({ result });
    }

    return NextResponse.json({ error: "Unsupported AI feature" }, { status: 400 });
  } catch (err) {
    console.error("AI API error:", err);
    return NextResponse.json({ error: "AI generation failed" }, { status: 500 });
  }
}
