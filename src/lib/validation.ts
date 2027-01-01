import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isSafeHttpOrUploadUrl } from "./security";

export const cuidOrIdSchema = z.string().trim().min(1).max(64);
export const shortTextSchema = z.string().trim().min(1).max(200);
export const longTextSchema = z.string().trim().min(1).max(2000);
export const descriptionTextSchema = z.string().trim().min(1).max(5000);
export const hexColorSchema = z.string().trim().regex(/^#[0-9a-fA-F]{3,8}$/);
export const safeUploadUrlSchema = z
  .string()
  .trim()
  .max(1000)
  .refine((val) => isSafeHttpOrUploadUrl(val), {
    message: "Invalid URL",
  });

export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;
export const UPLOAD_MIME_EXTENSIONS: Record<string, readonly string[]> = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "application/pdf": [".pdf"],
  "text/csv": [".csv"],
  "video/mp4": [".mp4"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [".docx"],
};
export const UPLOAD_ALLOWED_EXTENSIONS = new Set<string>(
  Object.values(UPLOAD_MIME_EXTENSIONS).flat()
);

export const uploadMetadataSchema = z
  .object({
    fileName: z.string().trim().min(1).max(200),
    contentType: z.string().trim().min(1).max(150),
    size: z.coerce.number().int().min(1).max(UPLOAD_MAX_BYTES),
    category: z.string().trim().max(60).optional(),
  })
  .superRefine((data, ctx) => {
    const allowedExts = UPLOAD_MIME_EXTENSIONS[data.contentType];
    if (!allowedExts) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["contentType"],
        message: "Unsupported file type",
      });
      return;
    }
    const dotIdx = data.fileName.lastIndexOf(".");
    const ext = dotIdx >= 0 ? data.fileName.slice(dotIdx).toLowerCase() : "";
    if (!ext || !UPLOAD_ALLOWED_EXTENSIONS.has(ext) || !allowedExts.includes(ext)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fileName"],
        message: "File extension does not match allowed MIME type",
      });
    }
  });

export const aiGenerateSchema = z
  .object({
    mode: z.preprocess(
      (v) => (typeof v === "string" ? v.trim().toUpperCase() : v),
      z.enum(["QUESTION_PAPER", "LESSON_PLAN", "CIRCULAR"]).optional().default("QUESTION_PAPER")
    ),
    prompt: z.string().trim().min(1).max(4000).optional(),
    payload: z
      .record(z.string().max(64), z.string().trim().max(4000))
      .optional()
      .default({}),
  })
  .superRefine((data, ctx) => {
    const hasPrompt = typeof data.prompt === "string" && data.prompt.length > 0;
    const payloadValues = Object.values(data.payload).filter((v) => v.length > 0);
    if (!hasPrompt && payloadValues.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["prompt"],
        message: "Prompt or payload content is required.",
      });
      return;
    }
    const combinedLen = (data.prompt?.length ?? 0) + payloadValues.join(" ").length;
    if (combinedLen > 4000) {
      ctx.addIssue({
        code: z.ZodIssueCode.too_big,
        maximum: 4000,
        type: "string",
        inclusive: true,
        path: ["prompt"],
        message: "Prompt exceeds 4000 characters.",
      });
    }
  });

/**
 * Formats Zod validation issues into a generic message listing only field names,
 * never echoing raw user-supplied values.
 */
export function formatValidationError(error: z.ZodError): string {
  const fields = Array.from(
    new Set(
      error.issues
        .map((issue) => issue.path.map(String).join("."))
        .filter((f) => f.length > 0)
    )
  );
  if (fields.length === 0) {
    return "Invalid request.";
  }
  return `Invalid request: ${fields.join(", ")}`;
}

/**
 * Safely parses JSON and validates it against a Zod schema, returning either
 * `{ ok: true, data }` or a 400 NextResponse with a generic field-only message.
 */
export async function parseValidatedJson<TSchema extends z.ZodTypeAny>(
  req: NextRequest,
  schema: TSchema
): Promise<
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; response: NextResponse }
> {
  const raw = await req.json().catch(() => null);
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: formatValidationError(parsed.error) },
        { status: 400 }
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export function validateWithSchema<TSchema extends z.ZodTypeAny>(
  input: unknown,
  schema: TSchema
):
  | { ok: true; data: z.infer<TSchema> }
  | { ok: false; response: NextResponse } {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: formatValidationError(parsed.error) },
        { status: 400 }
      ),
    };
  }
  return { ok: true, data: parsed.data };
}

export const PUBLIC_MAX_BODY_BYTES = 16 * 1024;

export const phoneInputSchema = z
  .string()
  .trim()
  .max(20)
  .refine(
    (v) => {
      if (!/^[0-9+\-\s().]+$/.test(v)) return false;
      const digits = v.replace(/\D/g, "");
      return digits.length >= 8 && digits.length <= 15;
    },
    { message: "Invalid phone number" }
  );

/**
 * Reads a JSON request body bounded by `maxBytes` (checking Content-Length first
 * and actual UTF-8 byte length after reading, returning 413 if exceeded).
 */
export async function readBoundedJsonBody(
  req: NextRequest,
  maxBytes = PUBLIC_MAX_BODY_BYTES
): Promise<
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; response: NextResponse }
> {
  const declaredLen = req.headers.get("content-length");
  if (declaredLen !== null) {
    const parsedLen = Number(declaredLen);
    if (Number.isFinite(parsedLen) && parsedLen > maxBytes) {
      return {
        ok: false,
        response: NextResponse.json({ error: "Payload too large." }, { status: 413 }),
      };
    }
  }

  let rawText: string;
  try {
    rawText = await req.text();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid request." }, { status: 400 }),
    };
  }

  if (Buffer.byteLength(rawText, "utf8") > maxBytes) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Payload too large." }, { status: 413 }),
    };
  }

  let parsed: unknown;
  try {
    parsed = rawText.trim().length > 0 ? JSON.parse(rawText) : {};
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid request." }, { status: 400 }),
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Invalid request." }, { status: 400 }),
    };
  }

  return { ok: true, data: parsed as Record<string, unknown> };
}
