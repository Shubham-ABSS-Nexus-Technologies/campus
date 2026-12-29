/**
 * Modular AI Service for CampusCore
 * Supports GEMINI_API_KEY or OPENAI_API_KEY when configured in .env,
 * with deterministic structured fallback when running offline/without keys.
 */
import { fetchWithTimeout } from "../timeout";
import { withCircuitBreaker } from "../circuit-breaker";

export interface QuestionPaperInput {
  className: string;
  subject: string;
  chapter: string;
  difficulty: "EASY" | "MEDIUM" | "HARD";
  totalMarks: number;
}

export interface QuestionPaperOutput {
  title: string;
  provider: string;
  sections: Array<{
    name: string;
    instructions: string;
    questions: Array<{ qNo: number; text: string; marks: number; bloomLevel: string }>;
  }>;
  answerKey?: string[];
}

export interface StudentRemarksInput {
  studentName: string;
  className: string;
  attendancePct: number;
  overallPct: number;
  strengths: string;
}

async function callGemini(prompt: string): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  try {
    return await withCircuitBreaker(
      "ai_gemini",
      async () => {
        const res = await fetchWithTimeout(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
          {
            method: "POST",
            timeoutMs: 20_000,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { responseMimeType: "application/json" },
            }),
          }
        );
        if (!res.ok) {
          if (res.status >= 500 || res.status === 429) {
            throw new Error(`Gemini HTTP ${res.status}`);
          }
          return null;
        }
        const data = await res.json();
        return data?.candidates?.[0]?.content?.parts?.[0]?.text ?? null;
      },
      () => null
    );
  } catch {
    return null;
  }
}

async function callOpenAI(prompt: string): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  try {
    return await withCircuitBreaker(
      "ai_openai",
      async () => {
        const res = await fetchWithTimeout("https://api.openai.com/v1/chat/completions", {
          method: "POST",
          timeoutMs: 20_000,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: "gpt-4o-mini",
            messages: [{ role: "user", content: prompt }],
            response_format: { type: "json_object" },
          }),
        });
        if (!res.ok) {
          if (res.status >= 500 || res.status === 429) {
            throw new Error(`OpenAI HTTP ${res.status}`);
          }
          return null;
        }
        const data = await res.json();
        return data?.choices?.[0]?.message?.content ?? null;
      },
      () => null
    );
  } catch {
    return null;
  }
}

export async function generateQuestionPaper(
  input: QuestionPaperInput
): Promise<QuestionPaperOutput> {
  const prompt = `Generate a structured CBSE/ICSE/NEP-2020 ${input.difficulty} difficulty question paper JSON for ${input.className}, Subject: ${input.subject}, Chapter: ${input.chapter}, Total Marks: ${input.totalMarks}. Return JSON with keys: title, sections (array of { name, instructions, questions: [{ qNo, text, marks, bloomLevel }] }), answerKey (array of brief marking scheme answers).`;

  const geminiRaw = await callGemini(prompt);
  if (geminiRaw) {
    try {
      const parsed = JSON.parse(geminiRaw);
      return { ...parsed, provider: "gemini-2.5-flash" };
    } catch {
      // fall through
    }
  }

  const openaiRaw = await callOpenAI(prompt);
  if (openaiRaw) {
    try {
      const parsed = JSON.parse(openaiRaw);
      return { ...parsed, provider: "openai-gpt-4o-mini" };
    } catch {
      // fall through
    }
  }

  // Structured Mock Fallback
  return {
    title: `${input.className} — ${input.subject}: ${input.chapter} (${input.difficulty})`,
    provider: "campuscore-mock-ai",
    sections: [
      {
        name: "Section A — Competency & Conceptual MCQs",
        instructions: "Attempt all questions. Each carries 1 mark.",
        questions: [
          {
            qNo: 1,
            text: `Identify the core principle governing ${input.chapter} in ${input.subject}.`,
            marks: 1,
            bloomLevel: "Remember",
          },
          {
            qNo: 2,
            text: `Which real-world scenario best demonstrates an application of ${input.chapter}?`,
            marks: 1,
            bloomLevel: "Apply",
          },
        ],
      },
      {
        name: "Section B — Short Answer Questions",
        instructions: "Answer in 40–60 words. Each carries 3 marks.",
        questions: [
          {
            qNo: 3,
            text: `Explain the relationship between key variables in ${input.chapter} with a neat example.`,
            marks: 3,
            bloomLevel: "Understand",
          },
          {
            qNo: 4,
            text: `Compare two standard approaches used to solve problems in ${input.chapter}.`,
            marks: 3,
            bloomLevel: "Analyze",
          },
        ],
      },
      {
        name: "Section C — Case Study & Long Answer (NEP 2020)",
        instructions: `Detailed analytical response (${Math.max(input.totalMarks - 8, 5)} marks).`,
        questions: [
          {
            qNo: 5,
            text: `Design a step-by-step solution for a practical problem based on ${input.chapter} and justify your reasoning.`,
            marks: Math.max(input.totalMarks - 8, 5),
            bloomLevel: "Create",
          },
        ],
      },
    ],
  };
}

export async function generateStudentRemarks(
  input: StudentRemarksInput
): Promise<{ remark: string; actionPlan: string; provider: string }> {
  const prompt = `Write a constructive NEP-2020 holistic teacher remark JSON for student ${input.studentName} (${input.className}), Attendance: ${input.attendancePct}%, Overall Score: ${input.overallPct}%, Strengths: ${input.strengths}. Return JSON with keys: remark, actionPlan.`;

  const geminiRaw = await callGemini(prompt);
  if (geminiRaw) {
    try {
      const parsed = JSON.parse(geminiRaw);
      return { ...parsed, provider: "gemini-2.5-flash" };
    } catch {
      // fall through
    }
  }

  const openaiRaw = await callOpenAI(prompt);
  if (openaiRaw) {
    try {
      const parsed = JSON.parse(openaiRaw);
      return { ...parsed, provider: "openai-gpt-4o-mini" };
    } catch {
      // fall through
    }
  }

  const tier =
    input.overallPct >= 85
      ? "exemplary academic consistency"
      : input.overallPct >= 65
      ? "steady conceptual progress"
      : "developing foundational clarity";

  return {
    provider: "campuscore-mock-ai",
    remark: `${input.studentName} demonstrates ${tier} in ${input.className} with ${input.attendancePct}% attendance. Notable strengths include ${input.strengths || "active classroom participation"}.`,
    actionPlan:
      input.overallPct >= 85
        ? "Encourage participation in Olympiad/enrichment projects and peer mentoring."
        : "Schedule weekly practice worksheets and targeted concept revision before Term 2.",
  };
}
