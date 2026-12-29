import { fetchWithTimeout } from "./timeout";
import { withCircuitBreaker } from "./circuit-breaker";

/**
 * Edge & Node compatible Redis client using HTTP REST API
 * (`UPSTASH_REDIS_REST_URL` + `UPSTASH_REDIS_REST_TOKEN` or `REDIS_REST_URL` + `REDIS_REST_TOKEN`),
 * with automatic process-local Map fallback when Redis env vars are not configured.
 */

interface LocalCacheEntry {
  value: string;
  expiresAt: number;
}

const globalForLocalRedis = globalThis as unknown as {
  __campusRedisFallbackMap?: Map<string, LocalCacheEntry>;
  __campusRedisCounterMap?: Map<string, { count: number; expiresAt: number }>;
};

function getLocalMap() {
  return (globalForLocalRedis.__campusRedisFallbackMap ??= new Map());
}

function getCounterMap() {
  return (globalForLocalRedis.__campusRedisCounterMap ??= new Map());
}

function getRedisRestConfig(): { url: string; token: string } | null {
  const url = (
    process.env.UPSTASH_REDIS_REST_URL ??
    process.env.REDIS_REST_URL ??
    ""
  )
    .trim()
    .replace(/\/$/, "");
  const token = (
    process.env.UPSTASH_REDIS_REST_TOKEN ??
    process.env.REDIS_REST_TOKEN ??
    ""
  ).trim();
  if (!url || !token) return null;
  return { url, token };
}

export function isRedisConfigured(): boolean {
  return Boolean(getRedisRestConfig());
}

async function execRedisCommand(command: Array<string | number>): Promise<unknown> {
  const cfg = getRedisRestConfig();
  if (!cfg) return null;

  return withCircuitBreaker(
    "redis_rest",
    async () => {
      const res = await fetchWithTimeout(cfg.url, {
        method: "POST",
        timeoutMs: 2_500,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cfg.token}`,
        },
        body: JSON.stringify(command),
      });
      if (!res.ok) {
        throw new Error(`Redis HTTP ${res.status}`);
      }
      const data = (await res.json()) as { result?: unknown };
      return data.result ?? null;
    },
    () => null
  );
}

export async function redisGetJson<T>(key: string): Promise<T | null> {
  const cfg = getRedisRestConfig();
  if (cfg) {
    const raw = await execRedisCommand(["GET", key]);
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return null;
      }
    }
    return null;
  }

  const hit = getLocalMap().get(key);
  if (!hit) return null;
  if (hit.expiresAt <= Date.now()) {
    getLocalMap().delete(key);
    return null;
  }
  try {
    return JSON.parse(hit.value) as T;
  } catch {
    return null;
  }
}

export async function redisSetJson(
  key: string,
  value: unknown,
  ttlSeconds: number
): Promise<void> {
  const serialized = JSON.stringify(value);
  const cfg = getRedisRestConfig();
  if (cfg) {
    await execRedisCommand(["SET", key, serialized, "EX", Math.max(1, Math.floor(ttlSeconds))]);
    return;
  }

  getLocalMap().set(key, {
    value: serialized,
    expiresAt: Date.now() + Math.max(1, ttlSeconds) * 1000,
  });
}

export async function redisDel(key: string): Promise<void> {
  const cfg = getRedisRestConfig();
  if (cfg) {
    await execRedisCommand(["DEL", key]);
    return;
  }
  getLocalMap().delete(key);
}

export async function redisIncrWindow(
  key: string,
  windowSeconds: number
): Promise<number> {
  const cfg = getRedisRestConfig();
  if (cfg) {
    const count = await execRedisCommand(["INCR", key]);
    const numeric = Number(count ?? 0);
    if (numeric === 1) {
      await execRedisCommand(["EXPIRE", key, Math.max(1, Math.floor(windowSeconds))]);
    }
    if (Number.isFinite(numeric) && numeric > 0) {
      return numeric;
    }
  }

  // Fallback per-process fixed window
  const now = Date.now();
  const counters = getCounterMap();
  const cur = counters.get(key);
  if (!cur || cur.expiresAt <= now) {
    counters.set(key, { count: 1, expiresAt: now + Math.max(1, windowSeconds) * 1000 });
    return 1;
  }
  cur.count += 1;
  counters.set(key, cur);
  return cur.count;
}
