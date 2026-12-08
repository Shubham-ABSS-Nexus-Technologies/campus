interface RateBucket {
  timestamps: number[];
}

const store = new Map<string, RateBucket>();

/**
 * Lightweight in-memory sliding-window rate limiter.
 * Suitable for single-instance / edge-friendly brute-force & spam protection.
 */
export function checkRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000
): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const bucket = store.get(key) ?? { timestamps: [] };

  bucket.timestamps = bucket.timestamps.filter((t) => t > cutoff);

  if (bucket.timestamps.length >= limit) {
    store.set(key, bucket);
    return { allowed: false, remaining: 0 };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return { allowed: true, remaining: limit - bucket.timestamps.length };
}

export function getClientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}
