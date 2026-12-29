import { NextRequest, NextResponse } from "next/server";
import { AiFeature, Prisma, Role } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { generateQuestionPaper, generateStudentRemarks } from "@/lib/ai/provider";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { checkAiSpendingCaps } from "@/lib/ai/guard";
import { observeApi } from "@/lib/logger";

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/ai", method: "POST" }, async () => {
    try {
      const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
      const schoolId = assertTenantId(session.schoolId);
      const modCheck = await assertSchoolModuleEnabled(schoolId, "AI_ASSISTANT");
      if (!modCheck.ok) {
        return NextResponse.json({ error: modCheck.error }, { status: 403 });
      }

      const rl = await checkDistributedRateLimit(`ai:${schoolId}:${session.userId}`, 15, 60_000);
      if (!rl.allowed) {
        return NextResponse.json(
          { error: "AI rate limit exceeded. Please wait a minute." },
          { status: 429 }
        );
      }

      const cap = await checkAiSpendingCaps(schoolId);
      if (!cap.allowed) {
        return NextResponse.json({ error: cap.error }, { status: 429 });
      }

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
  });
}
