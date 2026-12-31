import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import crypto from "crypto";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { getSession, hasActivePermission } from "@/lib/auth";
import { checkDistributedRateLimit, getClientIp } from "@/lib/rate-limit";
import { createS3PresignedPutUrl, isCloudStorageConfigured } from "@/lib/storage";

const ALLOWED_BRANDING_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/webp": "webp",
};

const MAX_BRANDING_BYTES = 5 * 1024 * 1024; // 5MB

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

export async function POST(req: NextRequest) {
  try {
    const ip = getClientIp(req.headers);
    if (!(await checkDistributedRateLimit(`upload-branding:${ip}`, 30, 60_000)).allowed) {
      return NextResponse.json(
        { error: "Too many upload requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const session = await getSession();
    if (
      !session ||
      (session.role !== Role.SUPER_ADMIN &&
        session.role !== Role.SCHOOL_ADMIN &&
        session.role !== Role.ACCOUNTANT &&
        !hasActivePermission(session, "fees.collect"))
    ) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json({ error: "No image file provided." }, { status: 400 });
    }

    const ext = ALLOWED_BRANDING_TYPES[file.type.toLowerCase()];
    if (!ext) {
      return NextResponse.json(
        { error: "Unsupported image format. Please upload PNG, JPG, or WEBP." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BRANDING_BYTES) {
      return NextResponse.json(
        { error: "Image size exceeds the 5MB limit." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const prefix = session.schoolId ?? "platform";

    if (isCloudStorageConfigured()) {
      const presigned = await createS3PresignedPutUrl({
        schoolId: prefix,
        fileName: `branding-${Date.now()}.${ext}`,
        contentType: file.type,
        category: "branding",
      });
      const putRes = await fetch(presigned.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: buffer,
      });
      if (!putRes.ok) {
        return NextResponse.json({ error: "Cloud storage upload failed." }, { status: 502 });
      }
      return NextResponse.json({ url: presigned.publicUrl });
    }

    const uploadDir = await resolveUploadDir();
    const publicDir = path.join(uploadDir, "public");
    await mkdir(publicDir, { recursive: true });
    const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, "");
    const filename = `pub-${safePrefix}-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    await writeFile(path.join(publicDir, filename), buffer);

    return NextResponse.json({ url: `/api/uploads/${filename}` });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upload failed";
    if (msg === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (msg === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    return NextResponse.json({ error: "Failed to upload branding image." }, { status: 500 });
  }
}
