import { NextRequest, NextResponse } from "next/server";
import { AiFeature, Prisma, Role } from "@prisma/client";
import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { assertSchoolModuleEnabled } from "@/lib/plan-limits";
import { assertTenantId, prisma } from "@/lib/prisma";
import { checkDistributedRateLimit } from "@/lib/rate-limit";
import { fetchWithTimeout } from "@/lib/timeout";
import { observeApi } from "@/lib/logger";
import { withCircuitBreaker } from "@/lib/circuit-breaker";
import { aiGenerateSchema, parseValidatedJson } from "@/lib/validation";
import {
  AI_SYSTEM_INSTRUCTION,
  checkAiSpendingCaps,
  sanitizeAiInput,
  wrapUntrustedDataBlock,
} from "@/lib/ai/guard";

function buildPrompt(mode: string, payload: Record<string, string>): string {
  if (mode === "LESSON_PLAN") {
    return (
      `Create a structured classroom lesson plan (Warm-up, Core Instruction, Activity, Assessment) using ONLY the fields inside <untrusted_data>.\n\n` +
      wrapUntrustedDataBlock({
        subject: sanitizeAiInput(payload.subject, 100),
        chapter: sanitizeAiInput(payload.chapter, 140),
        duration: sanitizeAiInput(payload.duration || "45 mins", 40),
        objectives: sanitizeAiInput(payload.objectives || "Concept mastery", 220),
      })
    );
  }
  if (mode === "CIRCULAR") {
    return (
      `Write an official school/college circular (Subject, Date placeholder, Body, Principal sign-off) using ONLY the fields inside <untrusted_data>.\n\n` +
      wrapUntrustedDataBlock({
        topic: sanitizeAiInput(payload.topic, 160),
        audience: sanitizeAiInput(payload.audience || "Parents & Students", 80),
        tone: sanitizeAiInput(payload.tone || "Formal", 40),
      })
    );
  }
  return (
    `Generate a balanced Question Paper / Worksheet with clear sections and answer key hints using ONLY the fields inside <untrusted_data>.\n\n` +
    wrapUntrustedDataBlock({
      difficulty: sanitizeAiInput(payload.difficulty || "Medium", 30),
      className: sanitizeAiInput(payload.className, 60),
      subject: sanitizeAiInput(payload.subject, 100),
      topic: sanitizeAiInput(payload.topic, 140),
      questionTypes: sanitizeAiInput(payload.questionTypes || "MCQ, Short Answer, Long Answer", 120),
      totalMarks: sanitizeAiInput(payload.totalMarks || "50", 20),
    })
  );
}

function buildFallbackTemplate(mode: string, payload: Record<string, string>): string {
  if (mode === "LESSON_PLAN") {
    return `# Lesson Plan: ${payload.chapter || "Topic"}\nSubject: ${payload.subject || "General"} | Duration: ${payload.duration || "45 mins"}\n\n## Learning Objectives\n- ${payload.objectives || "Understand core concepts and apply them to practical examples."}\n\n## 1. Warm-Up (5 mins)\n- Quick recap of previous class and 2 probing questions.\n\n## 2. Core Instruction (20 mins)\n- Explain key definitions, diagrams, and worked examples.\n\n## 3. Guided Practice / Activity (15 mins)\n- Pair activity solving 3 graded problems.\n\n## 4. Exit Ticket & Homework (5 mins)\n- 2 quick check questions + textbook practice set.`;
  }
  if (mode === "CIRCULAR") {
    return `OFFICIAL CIRCULAR / NOTICE\n\nDate: ${new Date().toLocaleDateString("en-IN")}\nTo: ${payload.audience || "All Parents & Students"}\nSubject: ${payload.topic || "Important Campus Announcement"}\n\nDear ${payload.audience || "Parents and Students"},\n\nThis is to inform you regarding "${payload.topic || "the upcoming school schedule"}". Please ensure timely compliance and reach out to the class coordinator or campus office for any clarification.\n\nWarm regards,\nPrincipal / Campus Administration`;
  }
  return `# Question Paper: ${payload.subject || "Subject"} (${payload.className || "Class"})\nTopic: ${payload.topic || "Unit Assessment"} | Difficulty: ${payload.difficulty || "Medium"} | Max Marks: ${payload.totalMarks || "50"}\n\n## Section A — Multiple Choice Questions (10 x 1 = 10 Marks)\n1. Define the primary principle of ${payload.topic || "this unit"}.\n2. Identify the correct application example.\n\n## Section B — Short Answer Questions (5 x 4 = 20 Marks)\n1. Explain two real-world applications of ${payload.topic || "the concept"}.\n2. Compare key properties with suitable examples.\n\n## Section C — Long Answer / Analytical (2 x 10 = 20 Marks)\n1. Derive and illustrate the complete workflow with a labeled diagram.`;
}

export async function POST(req: NextRequest) {
  return observeApi({ route: "/api/ai/generate", method: "POST" }, async () => {
    try {
    const session = await requireAuth([Role.TEACHER, Role.SCHOOL_ADMIN]);
    const schoolId = assertTenantId(session.schoolId);
    const modCheck = await assertSchoolModuleEnabled(schoolId, "AI_ASSISTANT");
    if (!modCheck.ok) {
      return NextResponse.json({ error: modCheck.error }, { status: 403 });
    }

    if (!(await checkDistributedRateLimit(`ai-gen:${schoolId}:${session.userId}`, 15, 60_000)).allowed) {
      return NextResponse.json({ error: "Rate limit exceeded. Please wait a minute." }, { status: 429 });
    }

    const cap = await checkAiSpendingCaps(schoolId);
    if (!cap.allowed) {
      return NextResponse.json({ error: cap.error }, { status: 429 });
    }

    const parsed = await parseValidatedJson(req, aiGenerateSchema);
    if (!parsed.ok) return parsed.response;
    const mode = parsed.data.mode;
    const payload: Record<string, string> = {
      ...parsed.data.payload,
      ...(parsed.data.prompt && !parsed.data.payload.topic
        ? { topic: parsed.data.prompt }
        : {}),
    };
    const prompt = buildPrompt(mode, payload).slice(0, 4000);

    let content = "";
    let provider = "TEMPLATE_FALLBACK";

    const geminiKey = process.env.GEMINI_API_KEY;
    const openaiKey = process.env.OPENAI_API_KEY;

    if (geminiKey) {
      try {
        const text = await withCircuitBreaker(
          "ai_gemini",
          async () => {
            const res = await fetchWithTimeout(
              "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
              {
                method: "POST",
                timeoutMs: 20_000,
                headers: {
                  "Content-Type": "application/json",
                  "x-goog-api-key": geminiKey,
                },
                body: JSON.stringify({
                  systemInstruction: { parts: [{ text: AI_SYSTEM_INSTRUCTION }] },
                  contents: [{ parts: [{ text: prompt }] }],
                  generationConfig: { maxOutputTokens: 1500 },
                }),
              }
            );
            if (!res.ok) {
              if (res.status >= 500 || res.status === 429) {
                throw new Error(`Gemini HTTP ${res.status}`);
              }
              return null;
            }
            const json = await res.json();
            return json?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
          },
          () => null
        );
        if (text) {
          content = String(text);
          provider = "GEMINI_2_5_FLASH";
        }
      } catch {
        // Fallback cleanly
      }
    } else if (openaiKey) {
      try {
        const text = await withCircuitBreaker(
          "ai_openai",
          async () => {
            const res = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
              method: "POST",
              timeoutMs: 20_000,
              headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${openaiKey}`,
              },
              body: JSON.stringify({
                model: "gpt-4o-mini",
                max_tokens: 1500,
                messages: [
                  { role: "system", content: AI_SYSTEM_INSTRUCTION },
                  { role: "user", content: prompt },
                ],
              }),
            });
            if (!res.ok) {
              if (res.status >= 500 || res.status === 429) {
                throw new Error(`OpenAI HTTP ${res.status}`);
              }
              return null;
            }
            const json = await res.json();
            return json?.choices?.[0]?.message?.content ?? null;
          },
          () => null
        );
        if (text) {
          content = String(text);
          provider = "OPENAI";
        }
      } catch {
        // Fallback cleanly
      }
    }

    if (!content) {
      content = buildFallbackTemplate(mode, payload);
    }

    const feature =
      mode === "QUESTION_PAPER" ? AiFeature.QUESTION_PAPER : AiFeature.STUDENT_REMARKS;

    await prisma.aiGenerationLog.create({
      data: {
        schoolId,
        userId: session.userId,
        feature,
        promptPayload: { mode, ...payload } as Prisma.InputJsonValue,
        responsePayload: { content } as Prisma.InputJsonValue,
        provider,
      },
    });

    return NextResponse.json({ content, provider, mode });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI generation failed";
    return NextResponse.json(
      { error: msg },
      { status: msg === "UNAUTHORIZED" ? 401 : msg === "FORBIDDEN" ? 403 : 500 }
    );
    }
  });
}
