import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { readFile } from "fs/promises";
import path from "path";
import { getSession } from "@/lib/auth";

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

const PRIVATE_DOC_EXTS = new Set([".pdf", ".csv", ".txt", ".docx", ".mp4"]);
const PRIVATE_CAT_RE =
  /-(general|student|student-photo|homework|document|documents|material|materials|admission|assignment|medical|certificate)-\d{13}-[a-f0-9]{8}\./i;

function isPrivateUpload(filename: string, ext: string): boolean {
  return (
    filename.startsWith("priv-") ||
    PRIVATE_DOC_EXTS.has(ext) ||
    PRIVATE_CAT_RE.test(filename)
  );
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

  const requiresAuth = isPrivateUpload(filename, ext);
  if (requiresAuth) {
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
  }

  const candidateDirs = [
    process.env.UPLOAD_DIR?.trim() || "/home/ubuntu/campuscore-uploads",
    path.join(process.cwd(), ".uploads"),
  ];

  for (const dir of candidateDirs) {
    try {
      const data = await readFile(path.join(dir, filename));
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
      return new NextResponse(data, {
        status: 200,
        headers,
      });
    } catch {
      // Try next directory
    }
  }

  return NextResponse.json({ error: "File not found" }, { status: 404 });
}
