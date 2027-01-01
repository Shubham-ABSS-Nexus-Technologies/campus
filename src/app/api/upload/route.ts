import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { requireAuth } from "@/lib/auth";
import { assertTenantId } from "@/lib/prisma";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  createS3PresignedPutUrl,
  isCloudStorageConfigured,
} from "@/lib/storage";
import { fetchWithTimeout } from "@/lib/timeout";
import { logError } from "@/lib/logger";
import {
  parseValidatedJson,
  uploadMetadataSchema,
  validateWithSchema,
} from "@/lib/validation";

async function resolveUploadDir(): Promise<string> {
  const configured = process.env.UPLOAD_DIR?.trim() || "/home/ubuntu/campuscore-uploads";
  try {
    await mkdir(configured, { recursive: true });
    return configured;
  } catch {
    const localFallback = path.join(process.cwd(), ".uploads");
    await mkdir(localFallback, { recursive: true });
    return localFallback;
  }
}

/**
 * POST /api/upload
 * 1) JSON body { fileName, contentType, size } -> returns S3/R2 presigned PUT URL (if configured) or mode: "LOCAL"
 * 2) FormData with `file` -> uploads to S3/R2 (if configured) or saves persistently outside build dir and serves via /api/uploads/<filename>
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`upload:${ip}`, 20, 60_000)).allowed) {
      return NextResponse.json({ error: "Too many upload requests. Please wait a minute." }, { status: 429 });
    }
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const ct = req.headers.get("content-type") ?? "";

    if (ct.includes("application/json")) {
      const parsed = await parseValidatedJson(req, uploadMetadataSchema);
      if (!parsed.ok) return parsed.response;
      const { fileName, contentType, category } = parsed.data;

      if (isCloudStorageConfigured()) {
        const presigned = await createS3PresignedPutUrl({
          schoolId,
          fileName,
          contentType,
          category,
        });
        return NextResponse.json({ mode: "S3", url: presigned.publicUrl, ...presigned });
      }

      return NextResponse.json({ mode: "LOCAL" });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const category = String(formData.get("category") ?? "general").replace(/[^a-zA-Z0-9_-]/g, "") || "general";
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    const metaCheck = validateWithSchema(
      {
        fileName: file.name,
        contentType: file.type,
        size: file.size,
        category,
      },
      uploadMetadataSchema
    );
    if (!metaCheck.ok) return metaCheck.response;

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `${schoolId}/${category}/${Date.now()}-${safeName}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    if (isCloudStorageConfigured()) {
      const presigned = await createS3PresignedPutUrl({
        schoolId,
        fileName: file.name,
        contentType: file.type,
        category,
      });
      const putRes = await fetchWithTimeout(presigned.uploadUrl, {
        method: "PUT",
        timeoutMs: 15_000,
        headers: { "Content-Type": file.type },
        body: buffer,
      });
      if (putRes.ok) {
        return NextResponse.json({
          mode: "S3",
          url: presigned.publicUrl,
          publicUrl: presigned.publicUrl,
          key: presigned.key,
        });
      }
    }

    const uploadDir = await resolveUploadDir();
    const privateDir = path.join(uploadDir, "private");
    await mkdir(privateDir, { recursive: true });
    const safePrefix = schoolId.replace(/[^a-zA-Z0-9_-]/g, "");
    const safeCat = category.replace(/[^a-zA-Z0-9_-]/g, "");
    const ext = path.extname(safeName).toLowerCase() || ".bin";
    const filename = `priv-${safePrefix}-${safeCat}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}${ext}`;
    await writeFile(path.join(privateDir, filename), buffer);

    const url = `/api/uploads/${filename}`;
    return NextResponse.json({ mode: "LOCAL", url, publicUrl: url, key: filename });
  } catch (err) {
    logError({ event: "upload_error", error: err instanceof Error ? err.message : String(err) });
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
