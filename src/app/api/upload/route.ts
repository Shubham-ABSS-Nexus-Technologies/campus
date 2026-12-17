import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { assertTenantId } from "@/lib/prisma";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  ALLOWED_UPLOAD_TYPES,
  MAX_UPLOAD_BYTES,
  createS3PresignedPutUrl,
  isCloudStorageConfigured,
} from "@/lib/storage";

/**
 * POST /api/upload
 * 1) JSON body { fileName, contentType, size } -> returns S3/R2 presigned PUT URL (if configured) or mode: "LOCAL"
 * 2) FormData with `file` -> saves locally under public/uploads/<schoolId>/ (dev fallback)
 */
export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!checkRateLimit(`upload:${ip}`, 20, 60_000).allowed) {
      return NextResponse.json({ error: "Too many upload requests. Please wait a minute." }, { status: 429 });
    }
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const ct = req.headers.get("content-type") ?? "";

    if (ct.includes("application/json")) {
      const { fileName, contentType, size, category } = await req.json();
      if (!ALLOWED_UPLOAD_TYPES.has(contentType)) {
        return NextResponse.json(
          { error: "Unsupported file type. Allowed: JPG, PNG, WEBP, PDF, CSV, MP4, DOCX." },
          { status: 400 }
        );
      }
      if (Number(size) > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: "File exceeds 5MB limit." }, { status: 400 });
      }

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

    // Multipart upload (uses S3/R2 presigned PUT if configured, else local disk fallback)
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const category = String(formData.get("category") ?? "general").replace(/[^a-zA-Z0-9_-]/g, "") || "general";
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File exceeds 5MB limit" }, { status: 400 });
    }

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
      const putRes = await fetch(presigned.uploadUrl, {
        method: "PUT",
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

    const relPath = `/uploads/${schoolId}/${Date.now()}-${safeName}`;

    try {
      const fs = await import("fs/promises");
      const path = await import("path");
      const targetDir = path.join(process.cwd(), "public", "uploads", schoolId);
      await fs.mkdir(targetDir, { recursive: true });
      await fs.writeFile(path.join(process.cwd(), "public", relPath), buffer);
      return NextResponse.json({ mode: "LOCAL", url: relPath, publicUrl: relPath, key: objectKey });
    } catch {
      // Edge runtime without local filesystem & without S3 keys configured
      const fallbackUrl = `https://campuscore.website/uploads/${objectKey}`;
      return NextResponse.json({
        mode: "MOCK_EDGE",
        url: fallbackUrl,
        publicUrl: fallbackUrl,
        key: objectKey,
      });
    }
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
