import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { readFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const MIME_BY_EXT: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".pdf": "application/pdf",
  ".csv": "text/csv; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".mp4": "video/mp4",
};

const PUBLIC_IMAGE_EXTS = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const LEGACY_PRIVATE_CAT_RE =
  /-(general|student|student-photo|homework|document|documents|material|materials|admission|assignment|medical|certificate)-\d{13}-[a-f0-9]{8}\./i;

async function isVerifiedLegacyBrandingFile(filename: string, ext: string): Promise<boolean> {
  if (!PUBLIC_IMAGE_EXTS.has(ext) || filename.startsWith("priv-") || LEGACY_PRIVATE_CAT_RE.test(filename)) {
    return false;
  }
  const urlPath = `/api/uploads/${filename}`;
  const [schoolHit, platformHit] = await Promise.all([
    prisma.school.findFirst({
      where: {
        OR: [{ logoUrl: urlPath }, { loginBgUrl: urlPath }, { receiptTemplateUrl: urlPath }],
      },
      select: { id: true },
    }),
    prisma.platformBranding.findFirst({
      where: { OR: [{ logoUrl: urlPath }, { loginBgUrl: urlPath }] },
      select: { id: true },
    }),
  ]);
  return Boolean(schoolHit || platformHit);
}

async function authorizePrivateRead(filename: string): Promise<NextResponse | null> {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.role !== Role.SUPER_ADMIN) {
    const cleanSchool = (session.schoolId ?? "").replace(/[^a-zA-Z0-9_-]/g, "");
    const belongsToSchool =
      Boolean(cleanSchool) &&
      (filename.startsWith(`priv-${cleanSchool}-`) || filename.startsWith(`${cleanSchool}-`));
    if (!belongsToSchool) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
  }
  return null;
}

function buildFileResponse(
  req: NextRequest,
  data: Buffer,
  contentType: string,
  requiresAuth: boolean
) {
  const etag = `"${crypto.createHash("sha256").update(data).digest("hex").slice(0, 20)}"`;
  const headers = {
    "Content-Type": contentType,
    ETag: etag,
    "X-Content-Type-Options": "nosniff",
    Vary: "Accept-Encoding",
    "Cache-Control": requiresAuth
      ? "private, max-age=3600"
      : "public, max-age=31536000, immutable",
  };
  if (req.headers.get("if-none-match")?.includes(etag)) {
    return new NextResponse(null, { status: 304, headers });
  }
  return new NextResponse(new Uint8Array(data), { status: 200, headers });
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ filename: string }> }
) {
  const { filename } = await context.params;
  if (!filename || !/^[a-zA-Z0-9._-]+$/.test(filename)) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const ext = path.extname(filename).toLowerCase();
  const contentType = MIME_BY_EXT[ext];
  if (!contentType) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 400 });
  }

  const candidateDirs = [
    process.env.UPLOAD_DIR?.trim() || "/home/ubuntu/campuscore-uploads",
    path.join(process.cwd(), ".uploads"),
  ];

  // 1. Dedicated private/ folder — ALWAYS requires auth + tenant ownership
  for (const dir of candidateDirs) {
    try {
      const data = await readFile(path.join(dir, "private", filename));
      const denied = await authorizePrivateRead(filename);
      if (denied) return denied;
      return buildFileResponse(req, data, contentType, true);
    } catch {
      // Not in private/
    }
  }

  // 2. Dedicated public/ folder — public ONLY for explicit pub-* image assets
  for (const dir of candidateDirs) {
    try {
      const data = await readFile(path.join(dir, "public", filename));
      const isPublic = filename.startsWith("pub-") && PUBLIC_IMAGE_EXTS.has(ext);
      if (!isPublic) {
        const denied = await authorizePrivateRead(filename);
        if (denied) return denied;
      }
      return buildFileResponse(req, data, contentType, !isPublic);
    } catch {
      // Not in public/
    }
  }

  // 3. Legacy flat root directory — default-private unless verified active DB branding image
  for (const dir of candidateDirs) {
    try {
      const data = await readFile(path.join(dir, filename));
      const isPublicBranding = await isVerifiedLegacyBrandingFile(filename, ext);
      if (!isPublicBranding) {
        const denied = await authorizePrivateRead(filename);
        if (denied) return denied;
      }
      return buildFileResponse(req, data, contentType, !isPublicBranding);
    } catch {
      // Not in root dir
    }
  }

  return NextResponse.json({ error: "File not found" }, { status: 404 });
}
