import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { logWarn } from "./logger";

const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000; // 24h

async function sha256Hex(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function extractIdempotencyKey(req: NextRequest): string | null {
  const raw = req.headers.get("idempotency-key") ?? req.headers.get("x-idempotency-key");
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 128) return null;
  return trimmed;
}

/**
 * Executes a route handler with optional HTTP `Idempotency-Key` replay safety.
 * If no `Idempotency-Key` header is sent, executes `handler()` normally.
 * When provided, stores { statusCode, responseBody } keyed by (scope, key) in PostgreSQL
 * so multiple servers / retries return the exact first response without duplicate side-effects.
 */
export async function withIdempotency(
  req: NextRequest,
  opts: {
    scope: string;
    rawBody: string;
    ttlMs?: number;
  },
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  handler: () => Promise<NextResponse<any>>
): Promise<NextResponse> {
  const key = extractIdempotencyKey(req);
  if (!key) {
    return handler();
  }

  const requestHash = await sha256Hex(opts.rawBody);
  const now = new Date();

  const existing = await prisma.idempotencyRecord.findUnique({
    where: { scope_key: { scope: opts.scope, key } },
  });

  if (existing) {
    if (existing.expiresAt > now) {
      if (existing.requestHash !== requestHash) {
        logWarn({
          event: "idempotency_payload_mismatch",
          meta: { scope: opts.scope, key },
        });
        return NextResponse.json(
          { error: "Idempotency-Key was already used with a different request payload." },
          { status: 409 }
        );
      }
      return NextResponse.json(existing.responseBody, {
        status: existing.statusCode,
        headers: { "X-Idempotent-Replay": "true" },
      });
    }

    await prisma.idempotencyRecord.delete({ where: { id: existing.id } }).catch(() => {});
  }

  const res = await handler();

  // Persist deterministic responses (skip transient 5xx so client retries can succeed)
  if (res.status < 500) {
    try {
      const responseBody = await res.clone().json();
      const expiresAt = new Date(Date.now() + (opts.ttlMs ?? DEFAULT_TTL_MS));
      await prisma.idempotencyRecord.upsert({
        where: { scope_key: { scope: opts.scope, key } },
        update: {
          requestHash,
          statusCode: res.status,
          responseBody: responseBody as Prisma.InputJsonValue,
          expiresAt,
        },
        create: {
          scope: opts.scope,
          key,
          requestHash,
          statusCode: res.status,
          responseBody: responseBody as Prisma.InputJsonValue,
          expiresAt,
        },
      });
    } catch {
      // Non-JSON responses skip idempotency cache safely
    }
  }

  return res;
}
