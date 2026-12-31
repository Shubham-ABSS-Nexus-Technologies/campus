import crypto from "crypto";
import { NextResponse } from "next/server";

export const EDGE_PUBLIC_CACHE_CONTROL = "public, s-maxage=60, stale-while-revalidate=300";
export const PRIVATE_ETAG_CACHE_CONTROL = "private, max-age=15, stale-while-revalidate=60";

/**
 * Computes a deterministic weak ETag for serialized JSON payloads so repeat
 * unchanged responses return HTTP 304 Not Modified with a 0 KB body.
 */
export function computeEtag(serializedBody: string): string {
  const digest = crypto.createHash("sha256").update(serializedBody).digest("hex").slice(0, 20);
  return `W/"${digest}"`;
}

function etagMatches(ifNoneMatchHeader: string | null, currentEtag: string): boolean {
  if (!ifNoneMatchHeader) return false;
  const trimmed = ifNoneMatchHeader.trim();
  if (trimmed === "*") return true;
  const normalize = (tag: string) => tag.trim().replace(/^W\//, "");
  const target = normalize(currentEtag);
  return trimmed.split(",").some((candidate) => normalize(candidate) === target);
}

export function jsonWithEtag(
  req: { headers: { get(name: string): string | null } },
  data: unknown,
  options?: {
    status?: number;
    cacheControl?: string;
    vary?: string;
    headers?: Record<string, string>;
  }
): NextResponse {
  const status = options?.status ?? 200;
  const serialized = JSON.stringify(data);
  const etag = computeEtag(serialized);
  const cacheControl = options?.cacheControl ?? EDGE_PUBLIC_CACHE_CONTROL;
  const vary = options?.vary ?? "Accept-Encoding";

  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    ETag: etag,
    "Cache-Control": cacheControl,
    Vary: vary,
    ...(options?.headers ?? {}),
  };

  if (status === 200 && etagMatches(req.headers.get("if-none-match"), etag)) {
    return new NextResponse(null, { status: 304, headers });
  }

  return new NextResponse(serialized, { status, headers });
}
