import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { assertTenantId } from "@/lib/prisma";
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
    const session = await requireAuth();
    const schoolId = assertTenantId(session.schoolId);
    const ct = req.headers.get("content-type") ?? "";

    if (ct.includes("application/json")) {
      const { fileName, contentType, size } = await req.json();
      if (!ALLOWED_UPLOAD_TYPES.has(contentType)) {
        return NextResponse.json(
          { error: "Unsupported file type. Allowed: PDF, PNG, JPG, MP4, DOCX." },
          { status: 400 }
        );
      }
      if (Number(size) > MAX_UPLOAD_BYTES) {
        return NextResponse.json({ error: "File exceeds 25MB limit." }, { status: 400 });
      }

      if (isCloudStorageConfigured()) {
        const presigned = await createS3PresignedPutUrl({
          schoolId,
          fileName,
          contentType,
        });
        return NextResponse.json({ mode: "S3", ...presigned });
      }

      return NextResponse.json({ mode: "LOCAL" });
    }

    // Multipart local fallback
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_UPLOAD_TYPES.has(file.type)) {
      return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File exceeds 25MB limit" }, { status: 400 });
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
    const relPath = `/uploads/${schoolId}/${Date.now()}-${safeName}`;

    try {
      const fs = await import("fs/promises");
      const path = await import("path");
      const targetDir = path.join(process.cwd(), "public", "uploads", schoolId);
      await fs.mkdir(targetDir, { recursive: true });
      const buffer = Buffer.from(await file.arrayBuffer());
      await fs.writeFile(path.join(process.cwd(), "public", relPath), buffer);
      return NextResponse.json({ mode: "LOCAL", publicUrl: relPath });
    } catch {
      // Edge runtime without local filesystem & without S3 keys configured
      return NextResponse.json({
        mode: "MOCK_EDGE",
        publicUrl: `https://campuscore.app/mock-files/${schoolId}/${safeName}`,
      });
    }
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
