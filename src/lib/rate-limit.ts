import { isRedisConfigured, redisIncrWindow } from "./redis";

interface RateBucket {
  timestamps: number[];
}

const store = new Map<string, RateBucket>();

/**
 * Lightweight in-memory sliding-window rate limiter.
 * Suitable for single-instance / fast synchronous edge protection.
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

/**
 * Multi-server distributed rate limiter using Redis atomic INCR + EXPIRE
 * when `UPSTASH_REDIS_REST_URL` / `REDIS_REST_URL` is configured,
 * falling back seamlessly to `checkRateLimit` on single-server deployments.
 */
export async function checkDistributedRateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000
): Promise<{ allowed: boolean; remaining: number }> {
  if (!isRedisConfigured()) {
    return checkRateLimit(key, limit, windowMs);
  }

  const windowSec = Math.max(1, Math.ceil(windowMs / 1000));
  const count = await redisIncrWindow(`rl:${key}`, windowSec);
  if (count > limit) {
    return { allowed: false, remaining: 0 };
  }
  return { allowed: true, remaining: Math.max(0, limit - count) };
}

export function getClientIp(headers: Headers): string {
  return (
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headers.get("x-real-ip") ||
    "127.0.0.1"
  );
}
