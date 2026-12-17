/**
 * S3 / Cloudflare R2 SigV4 Presigned Upload Helper + Local Disk Fallback
 * Zero external SDK dependencies — 100% Web Crypto compatible (Cloudflare Workers & Node.js).
 */

export const ALLOWED_UPLOAD_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "text/csv",
  "video/mp4",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

export function isCloudStorageConfigured(): boolean {
  return Boolean(
    process.env.S3_ENDPOINT &&
      process.env.S3_BUCKET &&
      process.env.S3_ACCESS_KEY_ID &&
      process.env.S3_SECRET_ACCESS_KEY
  );
}

function toHex(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

async function hmacSha256(key: ArrayBuffer | Uint8Array | string, data: string): Promise<ArrayBuffer> {
  const rawKey =
    typeof key === "string"
      ? new TextEncoder().encode(key)
      : key instanceof Uint8Array
      ? key
      : new Uint8Array(key);
  const cryptoKey = await crypto.subtle.importKey(
    "raw",
    rawKey.buffer as ArrayBuffer,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(data));
}

async function sha256Hex(data: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(data));
  return toHex(digest);
}

export async function createS3PresignedPutUrl(params: {
  schoolId: string;
  fileName: string;
  contentType: string;
  category?: string;
}): Promise<{ uploadUrl: string; publicUrl: string; key: string }> {
  const endpoint = (process.env.S3_ENDPOINT ?? "").replace(/\/$/, "");
  const region = process.env.S3_REGION ?? "auto";
  const bucket = process.env.S3_BUCKET ?? "campuscore-media";
  const accessKeyId = process.env.S3_ACCESS_KEY_ID ?? "";
  const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY ?? "";
  const publicBase = (
    process.env.NEXT_PUBLIC_CDN_URL ??
    process.env.S3_PUBLIC_URL ??
    `${endpoint}/${bucket}`
  ).replace(/\/$/, "");

  const safeName = params.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const safeCategory = (params.category ?? "general").replace(/[^a-zA-Z0-9_-]/g, "");
  const key = `${params.schoolId}/${safeCategory}/${Date.now()}-${safeName}`;

  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;

  const host = new URL(endpoint).host;
  const canonicalUri = `/${bucket}/${key}`;

  const queryParams = new URLSearchParams({
    "X-Amz-Algorithm": "AWS4-HMAC-SHA256",
    "X-Amz-Credential": `${accessKeyId}/${credentialScope}`,
    "X-Amz-Date": amzDate,
    "X-Amz-Expires": "300",
    "X-Amz-SignedHeaders": "host",
  });
  queryParams.sort();

  const canonicalRequest = [
    "PUT",
    canonicalUri,
    queryParams.toString(),
    `host:${host}\n`,
    "host",
    "UNSIGNED-PAYLOAD",
  ].join("\n");

  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    await sha256Hex(canonicalRequest),
  ].join("\n");

  const kDate = await hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = await hmacSha256(kDate, region);
  const kService = await hmacSha256(kRegion, "s3");
  const kSigning = await hmacSha256(kService, "aws4_request");
  const signature = toHex(await hmacSha256(kSigning, stringToSign));

  queryParams.set("X-Amz-Signature", signature);

  return {
    uploadUrl: `${endpoint}${canonicalUri}?${queryParams.toString()}`,
    publicUrl: `${publicBase}/${key}`,
    key,
  };
}
